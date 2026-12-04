from datetime import datetime
from pydantic  import BaseModel, ConfigDict, Field

class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    password: str = Field(min_length=6, max_length=72)

class UserLogin(BaseModel):
    username: str 
    password: str

class UserOut(BaseModel):
    id: int
    username: str
    model_config = ConfigDict(from_attributes=True)

class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class RoomCreate(BaseModel):
    name: str = Field(default='Private Chat', min_length=1, max_length=100)

class RoomJoin(BaseModel):
    code: str = Field(min_length=4, max_length=12)

class RoomOut(BaseModel):
    id: int
    code: str
    name: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MessageOut(BaseModel):
    id: int 
    room_code: str
    sender_id: int
    sender_username: str
    content: str
    created_at: datetime 