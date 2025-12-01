import numpy as np
from sentence_transformers import SentenceTransformer
import umap
from sklearn.cluster import KMeans
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

class LanguageProcessingService:
    def __init__(self, model_name="all-mpnet-base-v2"):
        # use a model name that works in your environment; adjust if needed
        self.model = SentenceTransformer(model_name)
        self.sentiment_analyzer = SentimentIntensityAnalyzer()
        # keep reducer and kmeans if you want to reuse them
        self.umap_reducer = None
        self.kmeans = None

    def generate_embeddings(self, texts):
        # texts: list of str OR list of dicts with 'message' key
        if not texts:
            return []
        if isinstance(texts[0], dict):
            raw = [t['message'] for t in texts]
        else:
            raw = texts
        emb = self.model.encode(raw, convert_to_tensor=False)
        # convert to lists of floats
        return [np.array(e, dtype=np.float32) for e in emb]

    def calculate_sentiment(self, text):
        if isinstance(text, (list, tuple)):
            # if list, compute for first element
            text = text[0] if text else ""
        return float(self.sentiment_analyzer.polarity_scores(text).get('compound', 0.0))

    def generate_clusters(self, embeddings, n_clusters=5):
        """
        embeddings: list or numpy array of shape (n_samples, dim)
        returns list of dicts [{'x':..,'y':..,'cluster':..}, ...]
        """
        if len(embeddings) < 2:
            return []

        X = np.array(embeddings)
        # reduce to 2D
        self.umap_reducer = umap.UMAP(n_components=2, random_state=42)
        coords = self.umap_reducer.fit_transform(X)

        n_clusters = min(n_clusters, len(embeddings))
        self.kmeans = KMeans(n_clusters=n_clusters, random_state=42, n_init="auto")
        labels = self.kmeans.fit_predict(coords)

        out = []
        for i, (x, y) in enumerate(coords):
            out.append({'x': float(x), 'y': float(y), 'cluster': int(labels[i])})
        return out

    def process_chat_data(self, messages):
        """
        messages: list of dicts {timestamp, sender, message, message_key (optional)}
        returns list of processed dicts with embeddings, sentiment and cluster coords (cluster may be None)
        """
        texts = [m['message'] for m in messages]
        embeddings = self.generate_embeddings(texts)  # list of np arrays
        sentiments = [self.calculate_sentiment(t) for t in texts]
        clusters = self.generate_clusters([e.tolist() for e in embeddings]) if len(embeddings) >= 2 else [None] * len(embeddings)

        processed = []
        for i, m in enumerate(messages):
            proc = {
                'message_key': m.get('message_key'),
                'timestamp': m['timestamp'],
                'sender': m.get('sender'),
                'message': m['message'],
                'embedding': embeddings[i].tolist() if hasattr(embeddings[i], 'tolist') else list(embeddings[i]),
                'sentiment': sentiments[i],
                'cluster_x': clusters[i]['x'] if clusters and i < len(clusters) and clusters[i] else None,
                'cluster_y': clusters[i]['y'] if clusters and i < len(clusters) and clusters[i] else None,
                'cluster': clusters[i]['cluster'] if clusters and i < len(clusters) and clusters[i] else None
            }
            processed.append(proc)
        return processed
