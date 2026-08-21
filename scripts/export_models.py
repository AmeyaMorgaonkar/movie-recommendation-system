import os
import ast
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.metrics.pairwise import cosine_similarity

print("Generating and exporting production model artifacts...")

os.makedirs('models', exist_ok=True)

# 1. Load raw datasets
movies = pd.read_csv('data/tmdb_5000_movies.csv')
credits = pd.read_csv('data/tmdb_5000_credits.csv')
ratings = pd.read_csv('data/ratings_small.csv')

print(f"Loaded: {len(movies)} movies, {len(credits)} credits, {len(ratings)} ratings.")

# 2. Parse features
def parse_json(val):
    try:
        return ast.literal_eval(val) if isinstance(val, str) else []
    except Exception:
        return []

def get_names(obj_list, limit=4):
    return [item['name'] for item in obj_list[:limit] if isinstance(item, dict) and 'name' in item]

def get_director(crew_list):
    for member in crew_list:
        if isinstance(member, dict) and member.get('job') == 'Director':
            return member.get('name', '')
    return ''

def sanitize(x):
    if isinstance(x, list):
        return [str.lower(i.replace(" ", "")) for i in x]
    elif isinstance(x, str):
        return str.lower(x.replace(" ", ""))
    return ""

movies['genres_list'] = movies['genres'].apply(parse_json).apply(lambda x: get_names(x, 4))
movies['keywords_list'] = movies['keywords'].apply(parse_json).apply(lambda x: get_names(x, 5))
credits['top_cast'] = credits['cast'].apply(parse_json).apply(lambda x: get_names(x, 3))
credits['director'] = credits['crew'].apply(parse_json).apply(get_director)

df = movies.merge(credits[['movie_id', 'director', 'top_cast']], left_on='id', right_on='movie_id')
df['overview'] = df['overview'].fillna('')
df['tagline'] = df['tagline'].fillna('')
df['release_date'] = pd.to_datetime(df['release_date'], errors='coerce')
df['release_year'] = df['release_date'].dt.year.fillna(0).astype(int)

# 3. IMDB Weighted Rating
C = df['vote_average'].mean()
m = df['vote_count'].quantile(0.80)

def compute_wr(row):
    v = row['vote_count']
    R = row['vote_average']
    return (v / (v + m) * R) + (m / (m + v) * C)

df['wr_score'] = df.apply(compute_wr, axis=1)
df['norm_pop_score'] = (df['wr_score'] - df['wr_score'].min()) / (df['wr_score'].max() - df['wr_score'].min())

# 4. Content Soup & Similarity
df['director_clean'] = df['director'].apply(sanitize)
df['cast_clean'] = df['top_cast'].apply(sanitize)
df['genres_clean'] = df['genres_list'].apply(sanitize)
df['keywords_clean'] = df['keywords_list'].apply(sanitize)

df['soup'] = df.apply(
    lambda x: ' '.join(x['keywords_clean']) + ' ' +
              ' '.join(x['cast_clean']) + ' ' +
              x['director_clean'] + ' ' +
              ' '.join(x['genres_clean']) + ' ' +
              x['overview'].lower(),
    axis=1
)

count_vec = CountVectorizer(stop_words='english', max_features=5000)
count_matrix = count_vec.fit_transform(df['soup'])
content_sim = cosine_similarity(count_matrix, count_matrix).astype(np.float32)

# 5. Collaborative Item Similarity
user_counts = ratings['userId'].value_counts()
active_users = user_counts[user_counts >= 10].index
f_ratings = ratings[ratings['userId'].isin(active_users)]

movie_counts = f_ratings['movieId'].value_counts()
popular_movies = movie_counts[movie_counts >= 15].index
f_ratings = f_ratings[f_ratings['movieId'].isin(popular_movies)]

item_user = f_ratings.pivot(index='movieId', columns='userId', values='rating').fillna(0)
collab_sim_matrix = cosine_similarity(item_user).astype(np.float32)
collab_movie_ids = list(item_user.index)
collab_id_to_idx = {m_id: idx for idx, m_id in enumerate(collab_movie_ids)}

# 6. Index maps
df = df.reset_index(drop=True)
title_to_idx = {title.lower().strip(): idx for idx, title in enumerate(df['title'])}
id_to_idx = {m_id: idx for idx, m_id in enumerate(df['id'])}

# 7. Precomputed genre charts
genres_set = sorted(list(set(g for sub in df['genres_list'] for g in sub if g)))
genre_charts = {}
for g in genres_set:
    sub_df = df[df['genres_list'].apply(lambda gl: g in gl)]
    genre_charts[g] = sub_df.sort_values('wr_score', ascending=False).head(20)[
        ['id', 'title', 'release_year', 'vote_average', 'vote_count', 'wr_score', 'overview', 'genres_list', 'director', 'top_cast']
    ].to_dict(orient='records')

# Popular overall top 20
genre_charts['Trending'] = df.sort_values('popularity', ascending=False).head(20)[
    ['id', 'title', 'release_year', 'vote_average', 'vote_count', 'wr_score', 'overview', 'genres_list', 'director', 'top_cast']
].to_dict(orient='records')

genre_charts['Top Rated'] = df.sort_values('wr_score', ascending=False).head(20)[
    ['id', 'title', 'release_year', 'vote_average', 'vote_count', 'wr_score', 'overview', 'genres_list', 'director', 'top_cast']
].to_dict(orient='records')

# 8. Save artifacts
metadata_cols = [
    'id', 'title', 'genres_list', 'keywords_list', 'overview', 'tagline',
    'release_date', 'release_year', 'runtime', 'vote_average', 'vote_count',
    'director', 'top_cast', 'wr_score', 'norm_pop_score', 'popularity'
]
clean_df = df[metadata_cols].copy()

clean_df.to_pickle('models/movies_df.pkl')
print("Saved models/movies_df.pkl")

joblib.dump(content_sim, 'models/content_similarity.joblib', compress=3)
print("Saved models/content_similarity.joblib")

collab_payload = {
    'matrix': collab_sim_matrix,
    'movie_ids': collab_movie_ids,
    'id_to_idx': collab_id_to_idx
}
joblib.dump(collab_payload, 'models/item_similarity.joblib', compress=3)
print("Saved models/item_similarity.joblib")

indices_payload = {
    'title_to_idx': title_to_idx,
    'id_to_idx': id_to_idx,
    'titles_list': clean_df[['id', 'title', 'release_year', 'vote_average', 'genres_list']].to_dict(orient='records')
}
with open('models/movie_indices.pkl', 'wb') as f:
    joblib.dump(indices_payload, f)
print("Saved models/movie_indices.pkl")

joblib.dump(genre_charts, 'models/genre_charts.pkl')
print("Saved models/genre_charts.pkl")

print("Artifact generation completed successfully.")
