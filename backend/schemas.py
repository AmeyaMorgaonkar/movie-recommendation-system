from typing import List, Optional
from pydantic import BaseModel, Field

class MovieCard(BaseModel):
    id: int
    title: str
    release_year: int
    vote_average: float
    vote_count: int
    genres: List[str]
    overview: str
    director: Optional[str] = ""
    top_cast: Optional[List[str]] = []
    poster_path: Optional[str] = None
    similarity_score: Optional[float] = None
    content_score: Optional[float] = None
    collab_score: Optional[float] = None
    popularity_score: Optional[float] = None
    algorithm_source: Optional[str] = None
    is_cold_start: Optional[bool] = False

class MovieDetail(MovieCard):
    tagline: Optional[str] = ""
    runtime: Optional[int] = 0
    keywords: Optional[List[str]] = []
    wr_score: Optional[float] = 0.0

class SearchItem(BaseModel):
    id: int
    title: str
    release_year: int
    vote_average: float
    genres: List[str]

class RecommendationResponse(BaseModel):
    query_movie: Optional[MovieCard] = None
    algorithm: str
    parameters: Optional[dict] = None
    cold_start_fallback: bool = False
    count: int
    recommendations: List[MovieCard]

class CompareResponse(BaseModel):
    query_movie: MovieCard
    content_recommendations: List[MovieCard]
    collaborative_recommendations: List[MovieCard]
    hybrid_recommendations: List[MovieCard]
    popularity_recommendations: List[MovieCard]
