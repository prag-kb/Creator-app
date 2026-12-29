from creatorapp_ai.model.open_ai_style_client import OpenAiStyleClient

from app.config import settings

# The language model, shared by the document chatbot and the calendar agent.
llm = OpenAiStyleClient(base_url=settings.ai_base_url, model=settings.ai_model, api_key=settings.ai_api_key)
