import secrets
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from backend.sockets.chat import sio
from backend.core.auth import get_current_user
from backend.core.database import get_db
from backend.models.chat import Message, Room, RoomMember, User
from backend.schemas.chat import MessageOut, RoomCreate, RoomJoin, RoomOut

router = APIRouter(prefix='/api/rooms', tags=['rooms'])

ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
MAX_ROOM_MEMBERS = 2

def generate_room_code(length: int=6) -> str:
    return "".join(secrets.choice(ROOM_CODE_CHARS) for _ in range(length))

@router.post("", response_model=RoomOut, status_code=status.HTTP_201_CREATED)
async def create_room(
    payload: RoomCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    code = generate_room_code()
    while (await db.execute(select(Room).where(Room.code == code))).scalar_one_or_none():
        code = generate_room_code()

    room = Room(
        code=code,
        name=payload.name.strip() or 'Private Chat',
        created_by=current_user.id
    )

    db.add(room)
    await db.flush()

    db.add(RoomMember(room_id=room.id, user_id=current_user.id))
    await db.commit()
    await db.refresh(room)
    return RoomOut.model_validate(room)

@router.post("/join", response_model=RoomOut)
async def join_room(
    payload: RoomJoin,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    code = payload.code.strip().upper()
    result = await db.execute(select(Room).where(Room.code == code))
    room = result.scalar_one_or_none()

    if not room: 
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Room not found. Check the room code",
        )

    member_check = await db.execute(
        select(RoomMember).where(
            RoomMember.room_id == room.id,
            RoomMember.user_id == current_user.id,
        )
    )

    if not member_check.scalar_one_or_none():
        count_result = await db.execute(
            select(func.count(RoomMember.id)).where(RoomMember.room_id == room.id)
        )

        if count_result.scalar_one() >= MAX_ROOM_MEMBERS:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail='This room already has 2 members',
            )

        db.add(RoomMember(room_id=room.id, user_id=current_user.id))
        await db.commit()

    return RoomOut.model_validate(room)


@router.get("", response_model=list[RoomOut])
async def list_my_rooms(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Room).join(RoomMember, RoomMember.room_id == Room.id).where(RoomMember.user_id == current_user.id).order_by(Room.created_at.desc())
    )

    rooms = result.scalars().all()
    return [RoomOut.model_validate(r) for r in rooms]

@router.get('/{code}/messages', response_model=list[MessageOut])
async def get_room_messages(
    code: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    normalized_code = code.strip().upper()
    room_res = await db.execute(select(Room).where(Room.code == normalized_code))
    room = room_res.scalar_one_or_none()

    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Room not found')

    member_res = await db.execute(
        select(RoomMember).where(RoomMember.room_id == room.id, RoomMember.user_id == current_user.id,)
    )
    if not member_res.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Join this room first')

    msg_res = await db.execute(
        select(Message).options(selectinload(Message.sender)).where(Message.room_id == room.id).order_by(Message.created_at.asc(), Message.id.asc())
    )

    messages = msg_res.scalars().all()

    return [
        MessageOut(
            id=m.id,
            room_code=room.code,
            sender_id=m.sender_id,
            sender_username=m.sender.username,
            content=m.content,
            created_at=m.created_at,
        )
        for m in messages
    ]

@router.delete('/{code}')
async def delete_room(
    code: str, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db),
):
    normalized_code = code.strip().upper()
    room_res = await db.execute(select(Room).where(Room.code == normalized_code))
    room = room_res.scalar_one_or_none()

    if not room :
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='Room not found',
        )

    member_res = await db.execute(
        select(RoomMember).where(
            RoomMember.room_id == room.id,
            RoomMember.user_id == current_user.id,
        )
    )

    if not member_res.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail='You are not a member of this room',
        )

    # if room.created_by != current_user.id:
    #     raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the creator can delete this room")

    room_code = room.code
    await db.delete(room)
    await db.commit()

    await sio.emit(
        'room_deleted',
        {'code': room_code, 'deleted_by': current_user.username},
        room=room_code,
    )

    await sio.close_room(room_code)

    return {'ok': True, 'code': room_code}