from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from services.chatbot_processor import ChatbotProcessor
from app.database import get_db
from pydantic import BaseModel
from typing import Optional

router = APIRouter()

class ChatRequest(BaseModel):
    user_id: str
    message: str

class ChatResponse(BaseModel):
    action: str
    status: str
    message: str
    field: Optional[str] = None
    request_id: Optional[str] = None

def get_chatbot_processor(db=Depends(get_db)):
    return ChatbotProcessor(db)

@router.post("/chatbot", response_model=ChatResponse)
async def chatbot(
    request: ChatRequest,
    background_tasks: BackgroundTasks,
    processor: ChatbotProcessor = Depends(get_chatbot_processor)
):
    """Process natural language commands from chatbot"""
    result = await processor.parse_and_execute(
        request.user_id, 
        request.message,
        background_tasks
    )
    return result

@router.get("/chatbot/suggestions")
async def get_suggestions(user_id: str, db=Depends(get_db)):
    """Get suggested actions for user"""
    processor = ChatbotProcessor(db)
    return await processor.get_suggestions(user_id)