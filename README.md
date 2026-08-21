# 🎬 CineMatch AI: Multi-Model Movie Recommendation System

An end-to-end local **Artificial Intelligence & Machine Learning (AIML) Portfolio Project** featuring 5 sequential pedagogical Jupyter notebooks, precomputed serialized model artifacts, a high-performance **FastAPI** backend, and an interactive **dark-theatre cinema web UI** for exploring and comparing recommendation algorithms in real-time.

---

## 🌟 Key Highlights & Features

- **Sequential ML Notebooks (01 to 05):** Clean, student-friendly notebooks covering EDA, Content-Based Filtering, Popularity Scoring, Collaborative Filtering, and Hybrid Fusion.
- **Multi-Algorithm Support:**
  - **⚡ Weighted Hybrid Recommender:** Dynamically tune Content ($\alpha$), Collaborative ($\beta$), and Popularity ($\gamma$) weights with real-time recalculation.
  - **🎯 Content-Based Engine:** Feature engineering on a 5,000-dimensional "Metadata Soup" (overview + director + top cast + keywords + genres) with Bag-of-Words vectorization and Cosine Similarity.
  - **🔥 Popularity & Trending (IMDB Weighted Rating):** Bayesian weighted rating formula resolving the Cold-Start problem and rating volume bias.
  - **👥 Item-Item Collaborative Filtering:** Sparsity-filtered user rating interaction matrix ($\ge 10$ user ratings, $\ge 15$ movie ratings) with TruncatedSVD latent factor modeling.
  - **⚖️ Side-by-Side Comparator:** Compare recommendations from different models simultaneously for any selected film.
- **Robust Cold-Start Fallback:** Intelligent fallback architecture that automatically reallocates weights to content similarity and popularity when user interaction history is sparse ($N < \text{threshold}$).
- **Production Backend:** FastAPI backend loading precomputed artifacts at startup for $<5\text{ms}$ latency responses with zero runtime retraining.
- **Cinema-Grade Web App:** Pure Vanilla HTML/CSS/JS frontend featuring a custom obsidian-and-gold theatre palette, autocomplete search, movie details modal, and dynamic poster integration with SVG fallback handling.
- **TMDB API Compliant:** Dynamic poster fetching via TMDB v3 API with in-memory caching and official attribution.

---

## 📐 System Architecture

```mermaid
flowchart TD
    subgraph Data Layer
        D1[tmdb_5000_movies.csv]
        D2[tmdb_5000_credits.csv]
        D3[ratings_small.csv]
    end

    subgraph Notebooks & ML Pipeline
        NB1[01_data.ipynb: JSON Parsing & EDA]
        NB2[02_content_based_filtering.ipynb: Metadata Soup & Cosine Sim]
        NB3[03_popularity_based_filtering.ipynb: IMDB Weighted Rating]
        NB4[04_collaborative_filtering.ipynb: Sparsity Reduction & Item-Item Matrix]
        NB5[05_hybrid.ipynb: Hybrid Fusion & Cold-Start Fallback]
        
        D1 & D2 --> NB1 --> NB2 & NB3
        D3 --> NB4
        NB2 & NB3 & NB4 --> NB5
    end

    subgraph Serialized Artifacts /models
        M1[movies_df.pkl]
        M2[content_similarity.joblib]
        M3[item_similarity.joblib]
        M4[movie_indices.pkl]
        M5[genre_charts.pkl]
        NB5 --> M1 & M2 & M3 & M4 & M5
    end

    subgraph FastAPI Backend
        API[FastAPI Server: backend/main.py]
        REC[Recommender Engine: recommender.py]
        TMDB[TMDB Client + Cache: tmdb_client.py]
        M1 & M2 & M3 & M4 & M5 --> REC --> API
        TMDB --> REC
    end

    subgraph Frontend Web App
        UI[Vanilla HTML/CSS/JS Web Interface]
        UI <-->|REST API| API
    end
```

---

## 🧮 Mathematical Formulations

### 1. Content-Based Cosine Similarity
Computes the cosine angle between two high-dimensional text vectors $\mathbf{u}$ and $\mathbf{v}$ generated from the metadata soup:

$$\text{Cosine Similarity}(\mathbf{u}, \mathbf{v}) = \frac{\mathbf{u} \cdot \mathbf{v}}{\|\mathbf{u}\|_2 \|\mathbf{v}\|_2} = \frac{\sum_{i=1}^{n} u_i v_i}{\sqrt{\sum_{i=1}^{n} u_i^2} \sqrt{\sum_{i=1}^{n} v_i^2}}$$

### 2. IMDB Weighted Rating (WR)
Prevents bias where movies with very few votes skew average ratings:

$$WR = \left(\frac{v}{v+m}\right) \cdot R + \left(\frac{m}{v+m}\right) \cdot C$$

- $v$: Number of votes for the movie (`vote_count`)
- $m$: Minimum votes threshold (80th percentile of catalog)
- $R$: Average rating of the movie (`vote_average`)
- $C$: Mean vote average across the whole report ($\approx 6.09$)

### 3. Item-Based Collaborative Filtering
Calculates similarity between two movie interaction vectors $\mathbf{r}_i$ and $\mathbf{r}_j$ across user ratings:

$$\text{Sim}_{\text{collab}}(i, j) = \frac{\mathbf{r}_i \cdot \mathbf{r}_j}{\|\mathbf{r}_i\|_2 \|\mathbf{r}_j\|_2}$$

### 4. Unified Hybrid Recommendation Score
Combines all three paradigms with flexible weighting and automated cold-start fallback:

$$\text{Hybrid Score} = \frac{\alpha \cdot \text{Sim}_{\text{Content}} + \beta \cdot \text{Sim}_{\text{Collab}} + \gamma \cdot \text{Score}_{\text{Popularity}}}{\alpha + \beta + \gamma}$$

**Cold-Start Rule:** If an item has insufficient rating history ($\text{ratings} < N$), $\beta \to 0$ and the score gracefully reallocates 100% weight to Content Similarity and Popularity:

$$\text{Fallback Score} = \frac{\alpha \cdot \text{Sim}_{\text{Content}} + \gamma \cdot \text{Score}_{\text{Popularity}}}{\alpha + \gamma}$$

---

## 📁 Repository Structure

```
movie-recommendation-system/
│
├── data/                                 # Datasets (TMDB 5000 + MovieLens)
│   ├── tmdb_5000_movies.csv              # Movie metadata
│   ├── tmdb_5000_credits.csv             # Cast and crew JSON
│   └── ratings_small.csv                 # 100,000 user ratings
│
├── notebooks/                            # Sequential pedagogical ML notebooks
│   ├── 01_data.ipynb                     # EDA, JSON parsing, genre distributions
│   ├── 02_content_based_filtering.ipynb  # CountVectorizer + Cosine Similarity
│   ├── 03_popularity_based_filtering.ipynb # IMDB Weighted Rating & cold-start charts
│   ├── 04_collaborative_filtering.ipynb  # Sparsity reduction & Item-Item CF
│   └── 05_hybrid.ipynb                   # Hybrid scoring + cold-start fallback & export
│
├── models/                               # Precomputed production artifacts
│   ├── movies_df.pkl                     # Processed metadata with precalculated scores
│   ├── content_similarity.joblib         # Top-K compressed content similarity matrix
│   ├── item_similarity.joblib            # Collaborative item-item similarity matrix
│   ├── movie_indices.pkl                 # Search index & title mapping dictionaries
│   └── genre_charts.pkl                  # Precomputed popularity charts by genre
│
├── backend/                              # FastAPI REST API & Static Server
│   ├── __init__.py
│   ├── main.py                           # Application routes & static mounting
│   ├── recommender.py                    # Inference engine loading models at startup
│   ├── tmdb_client.py                    # Dynamic poster client with local fallback
│   └── schemas.py                        # Pydantic response models
│
├── frontend/                             # Vanilla HTML/CSS/JS Single-Page App
│   ├── index.html                        # Dark-theatre cinema layout
│   ├── css/
│   │   └── style.css                     # Custom cinema palette & glassmorphism
│   └── js/
│       └── app.js                        # Autocomplete, hybrid sliders & API client
│
├── scripts/                              # Utility build & export scripts
│   ├── generate_notebooks.py             # Programmatically builds all 5 notebooks
│   └── export_models.py                  # Generates all /models artifacts
│
├── requirements.txt                      # Python dependencies
└── README.md                             # Comprehensive project documentation
```

---

## 🚀 Quickstart & Setup Guide

### 1. Clone or Open the Repository
```bash
cd d:/Ameya/Programming/Python/Projects/movie-recommendation-system
```

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

### 3. Generate Models (if not already built)
```bash
python scripts/export_models.py
```

### 4. (Optional) Configure TMDB API Key for High-Res Posters
To fetch dynamic high-resolution movie posters from TMDB, create a `.env` file in the root directory:
```env
TMDB_API_KEY=your_actual_tmdb_api_key_here
```
*(Note: If no API key is provided, the application will automatically fall back to built-in SVG film reel posters with zero errors.)*

### 5. Launch the Web Application
You can launch the web app with the single-command runner:
```bash
python run.py
```
Or directly with Uvicorn:
```bash
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

Open your browser and navigate to:
👉 **[http://127.0.0.1:8000](http://127.0.0.1:8000)**

---

## 🔌 API Reference Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check & model status |
| `GET` | `/api/search?q={query}&limit=8` | Instant search and autocomplete |
| `GET` | `/api/movie/{id}` | Detailed movie metadata & overview |
| `GET` | `/api/recommend/hybrid?title={title}&alpha=0.5&beta=0.3&gamma=0.2&n=10` | Weighted hybrid recommendations |
| `GET` | `/api/recommend/content?title={title}&n=10` | Content-based cosine similarity |
| `GET` | `/api/recommend/collaborative?title={title}&n=10` | Item-Item collaborative recommendations |
| `GET` | `/api/recommend/popularity?genre={genre}&n=10` | IMDB weighted rating charts |
| `GET` | `/api/recommend/compare?title={title}&n=5` | Side-by-side multi-algorithm comparison |
| `GET` | `/api/genres` | List of available genres and top charts |
| `GET` | `/docs` | Interactive Swagger / OpenAPI documentation |

---

## 🎨 UI & Design System

- **Cinema Dark-Theatre Palette:**
  - `Background Canvas:` `#0a0d14` (Deep obsidian black)
  - `Surface / Cards:` `#121622` (Midnight slate with glassmorphism)
  - `Primary Accent:` `#e5a93b` / `#f5c518` (Warm cinema amber gold)
  - `Secondary Accent:` `#e50914` (Theatre crimson)
  - `Tertiary Accent:` `#38bdf8` (Cyan cold-start badge)
- **Typography:** Google Fonts `Outfit` (Headings) and `Plus Jakarta Sans` (Body).
- **Graceful Image Fallbacks:** Built-in SVG poster generator ensuring seamless visual presentation when posters fail to load or API key is absent.

---

## 📜 TMDB Attribution & Compliance

> **Disclaimer:** This product uses the TMDB API but is not endorsed or certified by TMDB.
>
> All movie metadata, cast information, and posters are sourced from [The Movie Database (TMDB)](https://www.themoviedb.org/) and [MovieLens](https://grouplens.org/datasets/movielens/).

---

## 🎓 Author & Portfolio Context
Built as an educational AI/ML project demonstrating real-world recommender systems, feature engineering, vectorization, matrix factorization, and full-stack integration.