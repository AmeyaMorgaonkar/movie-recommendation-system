import os
import joblib
import numpy as np
import pandas as pd
from typing import List, Optional, Tuple, Dict, Any
from backend.schemas import MovieCard, MovieDetail, SearchItem
from backend.tmdb_client import tmdb_client

class RecommendationEngine:
    def __init__(self, models_dir: str = "models"):
        self.models_dir = models_dir
        self.movies_df: pd.DataFrame = None
        self.content_sim: np.ndarray = None
        self.collab_data: Dict[str, Any] = None
        self.movie_indices: Dict[str, Any] = None
        self.genre_charts: Dict[str, List[Dict[str, Any]]] = None
        self.load_models()

    def load_models(self):
        """Load all precomputed artifacts from disk at startup."""
        print(f"Loading recommendation models from {self.models_dir}...")
        
        movies_path = os.path.join(self.models_dir, "movies_df.pkl")
        content_path = os.path.join(self.models_dir, "content_similarity.joblib")
        collab_path = os.path.join(self.models_dir, "item_similarity.joblib")
        indices_path = os.path.join(self.models_dir, "movie_indices.pkl")
        genres_path = os.path.join(self.models_dir, "genre_charts.pkl")

        if not os.path.exists(movies_path):
            raise FileNotFoundError(f"Model artifacts not found in '{self.models_dir}'. Please run export_models.py first.")

        self.movies_df = pd.read_pickle(movies_path)
        self.content_sim = joblib.load(content_path)
        self.collab_data = joblib.load(collab_path)
        self.movie_indices = joblib.load(indices_path)
        self.genre_charts = joblib.load(genres_path)

        self.title_to_idx = self.movie_indices['title_to_idx']
        self.id_to_idx = self.movie_indices['id_to_idx']
        self.titles_list = self.movie_indices['titles_list']

        print(f"Engine ready! Catalog size: {len(self.movies_df)} movies.")

    def _resolve_movie(self, query: str | int) -> Optional[int]:
        """Resolves a title or movie ID to its internal index in movies_df."""
        if isinstance(query, int) or (isinstance(query, str) and query.isdigit()):
            m_id = int(query)
            return self.id_to_idx.get(m_id)
        
        key = str(query).strip().lower()
        if key in self.title_to_idx:
            return self.title_to_idx[key]
        
        # Partial match fallback
        for t, idx in self.title_to_idx.items():
            if key in t or t in key:
                return idx
        return None

    def _row_to_card(self, row: pd.Series, similarity_score: Optional[float] = None, 
                     source: str = "", cold_start: bool = False) -> MovieCard:
        """Convert a dataframe row to MovieCard schema with TMDB poster fetching."""
        m_id = int(row['id'])
        poster = tmdb_client.get_poster_url(m_id)
        return MovieCard(
            id=m_id,
            title=str(row['title']),
            release_year=int(row['release_year']),
            vote_average=float(round(row['vote_average'], 1)),
            vote_count=int(row['vote_count']),
            genres=list(row['genres_list']) if isinstance(row['genres_list'], (list, tuple)) else [],
            overview=str(row['overview']),
            director=str(row.get('director', '')),
            top_cast=list(row.get('top_cast', [])) if isinstance(row.get('top_cast'), (list, tuple)) else [],
            poster_path=poster,
            similarity_score=round(float(similarity_score), 4) if similarity_score is not None else None,
            algorithm_source=source,
            is_cold_start=cold_start
        )

    def search(self, query: str, limit: int = 10) -> List[SearchItem]:
        """Fast autocomplete and search over movie titles."""
        if not query or len(query.strip()) == 0:
            return []
        
        q = query.strip().lower()
        results = []
        for item in self.titles_list:
            if q in item['title'].lower():
                results.append(SearchItem(
                    id=item['id'],
                    title=item['title'],
                    release_year=item['release_year'],
                    vote_average=round(item['vote_average'], 1),
                    genres=item.get('genres_list', [])
                ))
                if len(results) >= limit:
                    break
        return results

    def get_movie_detail(self, movie_id: int) -> Optional[MovieDetail]:
        """Fetch full details for a single movie."""
        idx = self.id_to_idx.get(movie_id)
        if idx is None:
            return None
        
        row = self.movies_df.iloc[idx]
        poster = tmdb_client.get_poster_url(movie_id)
        return MovieDetail(
            id=movie_id,
            title=str(row['title']),
            release_year=int(row['release_year']),
            vote_average=float(round(row['vote_average'], 1)),
            vote_count=int(row['vote_count']),
            genres=list(row['genres_list']) if isinstance(row['genres_list'], (list, tuple)) else [],
            overview=str(row['overview']),
            director=str(row.get('director', '')),
            top_cast=list(row.get('top_cast', [])) if isinstance(row.get('top_cast'), (list, tuple)) else [],
            poster_path=poster,
            tagline=str(row.get('tagline', '')),
            runtime=int(row.get('runtime', 0)) if pd.notnull(row.get('runtime')) else 0,
            keywords=list(row.get('keywords_list', [])) if isinstance(row.get('keywords_list'), (list, tuple)) else [],
            wr_score=round(float(row.get('wr_score', 0)), 2)
        )

    def get_content_recommendations(self, query: str | int, top_n: int = 10) -> Tuple[Optional[MovieCard], List[MovieCard]]:
        """Content-based recommendations using precomputed metadata soup cosine similarity."""
        idx = self._resolve_movie(query)
        if idx is None:
            return None, []
        
        query_card = self._row_to_card(self.movies_df.iloc[idx], source="Query")
        sim_scores = list(enumerate(self.content_sim[idx]))
        sim_scores = sorted(sim_scores, key=lambda x: x[1], reverse=True)
        
        # Exclude self
        top_matches = [item for item in sim_scores if item[0] != idx][:top_n]
        
        recs = []
        for match_idx, score in top_matches:
            row = self.movies_df.iloc[match_idx]
            recs.append(self._row_to_card(row, similarity_score=score, source="Content-Based"))
        
        return query_card, recs

    def get_popularity_recommendations(self, genre: Optional[str] = None, top_n: int = 10) -> List[MovieCard]:
        """Popularity and trending recommendations via IMDB Weighted Rating."""
        if genre and genre in self.genre_charts:
            chart = self.genre_charts[genre][:top_n]
        else:
            chart = self.genre_charts.get('Trending', [])[:top_n]

        recs = []
        for item in chart:
            m_id = item['id']
            idx = self.id_to_idx.get(m_id)
            if idx is not None:
                row = self.movies_df.iloc[idx]
                recs.append(self._row_to_card(row, similarity_score=item.get('wr_score'), source="Popularity"))
        return recs

    def get_collaborative_recommendations(self, query: str | int, top_n: int = 10) -> Tuple[Optional[MovieCard], List[MovieCard], bool]:
        """Item-based Collaborative Filtering with cold-start fallback detection."""
        idx = self._resolve_movie(query)
        if idx is None:
            return None, [], False
        
        row = self.movies_df.iloc[idx]
        movie_id = int(row['id'])
        query_card = self._row_to_card(row, source="Query")

        collab_id_to_idx = self.collab_data['id_to_idx']
        collab_matrix = self.collab_data['matrix']
        collab_movie_ids = self.collab_data['movie_ids']

        if movie_id not in collab_id_to_idx:
            # Cold-start fallback: Use content recommendations
            _, fallback_recs = self.get_content_recommendations(query, top_n=top_n)
            for r in fallback_recs:
                r.is_cold_start = True
                r.algorithm_source = "Collaborative (Fallback: Content)"
            return query_card, fallback_recs, True

        c_idx = collab_id_to_idx[movie_id]
        c_sims = collab_matrix[c_idx]

        # Top similar items
        sorted_indices = np.argsort(c_sims)[::-1]
        recs = []
        for target_pos in sorted_indices:
            target_id = collab_movie_ids[target_pos]
            if target_id == movie_id:
                continue
            sim_score = c_sims[target_pos]
            if target_id in self.id_to_idx and sim_score > 0:
                t_idx = self.id_to_idx[target_id]
                t_row = self.movies_df.iloc[t_idx]
                recs.append(self._row_to_card(t_row, similarity_score=float(sim_score), source="Collaborative"))
            if len(recs) >= top_n:
                break

        # If too few collaborative recommendations found, pad with content recommendations
        if len(recs) < top_n:
            _, pad_recs = self.get_content_recommendations(query, top_n=top_n - len(recs))
            for pr in pad_recs:
                pr.is_cold_start = True
                pr.algorithm_source = "Collaborative (Padded)"
                recs.append(pr)

        return query_card, recs, False

    def get_hybrid_recommendations(self, query: str | int, alpha: float = 0.5, 
                                   beta: float = 0.3, gamma: float = 0.2, 
                                   top_n: int = 10) -> Tuple[Optional[MovieCard], List[MovieCard], bool]:
        """
        Unified Hybrid Recommendation Engine with explicit Cold-Start Fallback logic.
        Score = alpha * Content + beta * Collaborative + gamma * Popularity
        """
        idx = self._resolve_movie(query)
        if idx is None:
            return None, [], False
        
        row = self.movies_df.iloc[idx]
        movie_id = int(row['id'])
        query_card = self._row_to_card(row, source="Query")

        content_scores = self.content_sim[idx].copy()
        content_scores[idx] = 0.0

        collab_id_to_idx = self.collab_data['id_to_idx']
        collab_matrix = self.collab_data['matrix']
        collab_movie_ids = self.collab_data['movie_ids']

        collab_scores = np.zeros(len(self.movies_df), dtype=np.float32)
        has_collab = movie_id in collab_id_to_idx

        if has_collab:
            c_idx = collab_id_to_idx[movie_id]
            c_sims = collab_matrix[c_idx]
            for target_id, sim in zip(collab_movie_ids, c_sims):
                if target_id in self.id_to_idx and target_id != movie_id:
                    t_idx = self.id_to_idx[target_id]
                    collab_scores[t_idx] = sim

        pop_scores = self.movies_df['norm_pop_score'].values

        if has_collab and np.max(collab_scores) > 0:
            total_weight = alpha + beta + gamma
            if total_weight <= 0:
                total_weight = 1.0
            hybrid_scores = (alpha * content_scores + beta * collab_scores + gamma * pop_scores) / total_weight
            is_cold_start = False
        else:
            # Cold-Start Fallback: Reallocate 100% weight to Content & Popularity
            total_weight = alpha + gamma if (alpha + gamma) > 0 else 1.0
            hybrid_scores = ((alpha * content_scores) + (gamma * pop_scores)) / total_weight
            is_cold_start = True

        # Avoid recommending the query movie itself
        hybrid_scores[idx] = -1.0
        top_indices = np.argsort(hybrid_scores)[::-1][:top_n]

        recs = []
        for t_idx in top_indices:
            t_row = self.movies_df.iloc[t_idx]
            card = self._row_to_card(
                t_row, 
                similarity_score=float(hybrid_scores[t_idx]),
                source="Hybrid",
                cold_start=is_cold_start
            )
            card.content_score = round(float(content_scores[t_idx]), 4)
            card.collab_score = round(float(collab_scores[t_idx]), 4)
            card.popularity_score = round(float(pop_scores[t_idx]), 4)
            recs.append(card)

        return query_card, recs, is_cold_start

    def get_genres(self) -> List[str]:
        """Return available genres and predefined charts."""
        genres = [k for k in self.genre_charts.keys() if k not in ['Trending', 'Top Rated']]
        return ['Trending', 'Top Rated'] + sorted(genres)

# Global engine singleton
recommender = RecommendationEngine()
