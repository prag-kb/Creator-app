"""Dependency injection: the search and the chatbot are given their models and their storage here."""

from creatorapp_ai.model.ollama_embedder import OllamaEmbedder
from creatorapp_ai.rag.document_chatbot import DocumentChatbot
from creatorapp_ai.rag.document_search import DocumentSearch

from app.config import settings
from app.documents import repository
from app.llm import llm

# The store is the repository module itself: it has the two functions that PassageStore asks for.
document_search = DocumentSearch(OllamaEmbedder(settings.ai_base_url), store=repository)

document_chatbot = DocumentChatbot(document_search, llm)
