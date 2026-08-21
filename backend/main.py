import os
from typing import Optional, List
from fastapi import FastAPI, Query, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from backend.recommender import recommender
from backend.schemas import (
    MovieCard, MovieDetail, SearchItem, 
    RecommendationResponse, CompareResponse
)

app = FastAPI(
    title="Movie Recommendation System API",
    description="Local AIML Movie Recommender powered by Content-Based, Collaborative, Popularity, and Hybrid Algorithms.",
    version="1.0.0"
)

# API Endpoints
@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "movies_loaded": len(recommender.movies_df),
        "tmdb_configured": bool(os.getenv("TMDB_API_KEY"))
    }

@app.get("/api/genres", response_model=List[str])
async def get_genres():
    """Get list of available genres and popularity charts."""
    return recommender.get_genres()

@app.get("/api/search", response_model=List[SearchItem])
async def search_movies(q: str = Query(..., min_length=1, description="Movie title search query"),
                        limit: int = Query(8, ge=1, le=20)):
    """Instant search and autocomplete for movie titles."""
    return recommender.search(query=q, limit=limit)

@app.get("/api/movie/{movie_id}", response_model=MovieDetail)
async def get_movie(movie_id: int):
    """Retrieve detailed metadata for a specific movie."""
    detail = recommender.get_movie_detail(movie_id)
    if not detail:
        raise HTTPException(status_code=404, detail="Movie not found")
    return detail

@app.get("/api/recommend/content", response_model=RecommendationResponse)
async def recommend_content(
    title: Optional[str] = Query(None, description="Movie title"),
    movie_id: Optional[int] = Query(None, description="TMDB Movie ID"),
    n: int = Query(10, ge=1, le=30)
):
    """Content-based recommendations using metadata soup cosine similarity."""
    query = movie_id if movie_id is not None else title
    if not query:
        raise HTTPException(status_code=400, detail="Must provide either 'title' or 'movie_id'")
    
    query_card, recs = recommender.get_content_recommendations(query, top_n=n)
    if query_card is None:
        raise HTTPException(status_code=404, detail=f"Movie '{query}' not found")
    
    return RecommendationResponse(
        query_movie=query_card,
        algorithm="Content-Based (TF-IDF / CountVectorizer + Cosine Similarity)",
        parameters={"top_n": n},
        cold_start_fallback=False,
        count=len(recs),
        recommendations=recs
    )

@app.get("/api/recommend/popularity", response_model=RecommendationResponse)
async def recommend_popularity(
    genre: Optional[str] = Query(None, description="Genre name or 'Trending' / 'Top Rated'"),
    n: int = Query(10, ge=1, le=30)
):
    """Popularity recommendations using IMDB Weighted Rating formula."""
    recs = recommender.get_popularity_recommendations(genre=genre, top_n=n)
    return RecommendationResponse(
        query_movie=None,
        algorithm="Popularity-Based (IMDB Weighted Rating)",
        parameters={"genre": genre or "Trending", "top_n": n},
        cold_start_fallback=False,
        count=len(recs),
        recommendations=recs
    )

@app.get("/api/recommend/collaborative", response_model=RecommendationResponse)
async def recommend_collaborative(
    title: Optional[str] = Query(None, description="Movie title"),
    movie_id: Optional[int] = Query(None, description="TMDB Movie ID"),
    n: int = Query(10, ge=1, le=30)
):
    """Item-based Collaborative Filtering recommendations."""
    query = movie_id if movie_id is not None else title
    if not query:
        raise HTTPException(status_code=400, detail="Must provide either 'title' or 'movie_id'")
    
    query_card, recs, is_cold = recommender.get_collaborative_recommendations(query, top_n=n)
    if query_card is None:
        raise HTTPException(status_code=404, detail=f"Movie '{query}' not found")
    
    return RecommendationResponse(
        query_movie=query_card,
        algorithm="Collaborative Filtering (Item-Item Matrix)",
        parameters={"top_n": n},
        cold_start_fallback=is_cold,
        count=len(recs),
        recommendations=recs
    )

@app.get("/api/recommend/hybrid", response_model=RecommendationResponse)
async def recommend_hybrid(
    title: Optional[str] = Query(None, description="Movie title"),
    movie_id: Optional[int] = Query(None, description="TMDB Movie ID"),
    alpha: float = Query(0.5, ge=0.0, le=1.0, description="Content similarity weight"),
    beta: float = Query(0.3, ge=0.0, le=1.0, description="Collaborative similarity weight"),
    gamma: float = Query(0.2, ge=0.0, le=1.0, description="Popularity weight"),
    n: int = Query(10, ge=1, le=30)
):
    """Hybrid recommendation engine combining Content, Collaborative, and Popularity scores."""
    query = movie_id if movie_id is not None else title
    if not query:
        raise HTTPException(status_code=400, detail="Must provide either 'title' or 'movie_id'")
    
    query_card, recs, is_cold = recommender.get_hybrid_recommendations(
        query, alpha=alpha, beta=beta, gamma=gamma, top_n=n
    )
    if query_card is None:
        raise HTTPException(status_code=404, detail=f"Movie '{query}' not found")
    
    return RecommendationResponse(
        query_movie=query_card,
        algorithm="Weighted Hybrid Recommender",
        parameters={"alpha": alpha, "beta": beta, "gamma": gamma, "top_n": n},
        cold_start_fallback=is_cold,
        count=len(recs),
        recommendations=recs
    )

@app.get("/api/recommend/compare", response_model=CompareResponse)
async def compare_algorithms(
    title: Optional[str] = Query(None, description="Movie title"),
    movie_id: Optional[int] = Query(None, description="TMDB Movie ID"),
    n: int = Query(5, ge=1, le=10)
):
    """Retrieve side-by-side recommendations across all algorithms for comparison."""
    query = movie_id if movie_id is not None else title
    if not query:
        raise HTTPException(status_code=400, detail="Must provide either 'title' or 'movie_id'")
    
    q_card_c, recs_content = recommender.get_content_recommendations(query, top_n=n)
    if q_card_c is None:
        raise HTTPException(status_code=404, detail=f"Movie '{query}' not found")
    
    _, recs_collab, _ = recommender.get_collaborative_recommendations(query, top_n=n)
    _, recs_hybrid, _ = recommender.get_hybrid_recommendations(query, alpha=0.5, beta=0.3, gamma=0.2, top_n=n)
    recs_pop = recommender.get_popularity_recommendations(top_n=n)

    return CompareResponse(
        query_movie=q_card_c,
        content_recommendations=recs_content,
        collaborative_recommendations=recs_collab,
        hybrid_recommendations=recs_hybrid,
        popularity_recommendations=recs_pop
    )

# Mount Frontend Static Assets
frontend_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend")
if os.path.exists(frontend_path):
    app.mount("/css", StaticFiles(directory=os.path.join(frontend_path, "css")), name="css")
    app.mount("/js", StaticFiles(directory=os.path.join(frontend_path, "js")), name="js")

    @app.get("/")
    async def serve_root():
        return FileResponse(os.path.join(frontend_path, "index.html"))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8000, reload=True)
