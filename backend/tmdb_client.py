import os
import requests
from typing import Optional, Dict
from dotenv import load_dotenv

load_dotenv()

class TMDBClient:
    """
    Client for fetching movie posters and metadata from The Movie Database (TMDB) API.
    Gracefully falls back to None if API key is not configured or network fails.
    """
    def __init__(self):
        self.api_key = os.getenv("TMDB_API_KEY", "").strip()
        self.base_url = "https://api.themoviedb.org/3"
        self.image_base_url = "https://image.tmdb.org/t/p/w500"
        self._poster_cache: Dict[int, Optional[str]] = {}

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    def get_poster_url(self, tmdb_id: int) -> Optional[str]:
        """
        Fetch the poster image URL for a given TMDB movie ID.
        Uses in-memory caching to minimize external API requests.
        """
        if tmdb_id in self._poster_cache:
            return self._poster_cache[tmdb_id]

        if not self.is_configured:
            self._poster_cache[tmdb_id] = None
            return None

        try:
            url = f"{self.base_url}/movie/{tmdb_id}"
            params = {"api_key": self.api_key}
            response = requests.get(url, params=params, timeout=3.0)
            
            if response.status_code == 200:
                data = response.json()
                poster_path = data.get("poster_path")
                if poster_path:
                    full_url = f"{self.image_base_url}{poster_path}"
                    self._poster_cache[tmdb_id] = full_url
                    return full_url

            self._poster_cache[tmdb_id] = None
            return None
        except Exception:
            self._poster_cache[tmdb_id] = None
            return None

# Global Singleton Instance
tmdb_client = TMDBClient()
