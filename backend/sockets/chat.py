import socketio
from socketio.exceptions import ConnectionRefusedError
from sqlalchemy import select

from backend.core.auth import decode_access_token
from backend.core.config import FRONTEND_ORIGIN
from backend.core.database import AsyncSessionLocal
from backend.models.chat import Message, Room, RoomMember, User

sio = socketio.AsyncServer(
    async_mode='asgi',
    cors_allowed_origins=[FRONTEND_ORIGIN, "http://127.0.0.1:5173"]
)

@sio.event
async def connect(sid, environ, auth):
    token = (auth or {}).get('token')
    if not token:
        raise ConnectionRefusedError("Missing auth token")

    user_data = decode_access_token(token)
    if not user_data:
        raise ConnectionRefusedError("Invalid or expired token")

    async with AsyncSessionLocal() as db:
        result = await db.execute(select(User).where(User.id == user_data['id']))
        user = result.scalar_one_or_none()
        if not user: 
            raise ConnectionRefusedError("User not found")

        await sio.save_session(
            sid, {'user_id': user.id, 'username': user.username, 'room_code': None},
        )


@sio.event
async def disconnect(sid):
    try:
        session = await sio.get_session(sid)
    except KeyError: 
        return

    room_code = session.get('room_code')
    if room_code: 
        await sio.emit(
            'system_message',
            {'room_code': room_code, 'text': f'{session['username']} disconnected'},
            room=room_code,
            skip_sid=sid,
        )


@sio.event
async def join_room(sid, data):
    code = (data or {}).get('code', '').strip().upper()
    if not code:
        return {'ok': False, 'error': 'Room code is required'}

    session = await sio.get_session(sid)

    async with AsyncSessionLocal() as db:
        room_res = await db.execute(select(Room).where(Room.code == code))
        room = room_res.scalar_one_or_none()

        if not room:
            return {'ok': False, 'error': 'Room not found'}

        member_res = await db.execute(
            select(RoomMember).where(RoomMember.room_id == room.id, RoomMember.user_id == session['user_id'],)
        )

        if not member_res.scalar_one_or_none():
            return {'ok': False, 'error': 'You must join the room first'}

    prev_room = session.get('room_code')
    if prev_room and prev_room != code:
        await sio.leave_room(sid, prev_room)

    await sio.enter_room(sid, code)
    session['room_code'] = code
    await sio.save_session(sid, session)

    await sio.emit(
        'system_message',
        {'room_code': code, 'text': f'{session['username']} joined the chat'},
        room=code,
        skip_sid=sid,
    )
    return {'ok': True, 'code': code}

@sio.event
async def leave_room(sid, data):
    code = (data or {}).get('code', '').strip().upper()
    session = await sio.get_session(sid)

    if not code: 
        return {'ok': True}

    await sio.leave_room(sid, code)
    if session.get('room_code') == code:
        session['room_code'] = None
        await sio.save_session(sid, session)

    await sio.emit(
        'system_message',
        {'room_code': code, 'text': f'{session['username']} left the chat'},
        room=code,
        skip_sid=sid,
    )
    return {'ok': True}

@sio.event
async def send_message(sid, data):
    code = (data or {}).get('code', '').strip().upper()
    content = (data or {}).get('content', '').strip()
    if not code or not content:
        return {'ok': False, 'error': 'Message cannot be empty'}

    session = await sio.get_session(sid)

    async with AsyncSessionLocal() as db:
        room_res = await db.execute(select(Room).where(Room.code == code))
        room = room_res.scalar_one_or_none()
        if not room:
            return {'ok': False, 'error': 'Room not found'}

        member_res = await db.execute(
            select(RoomMember).where(
                RoomMember.room_id == room.id,
                RoomMember.user_id == session['user_id'],
            )
        )
        if not member_res.scalar_one_or_none():
            return {'ok': False, 'error': 'Not a member of this room'}

        msg = Message(
            room_id=room.id,
            sender_id=session['user_id'],
            content=content,
        )
        db.add(msg)
        await db.commit()
        await db.refresh(msg)

        payload = {
            'id': msg.id,
            'room_code': code,
            'sender_id': session['user_id'],
            'sender_username': session['username'],
            'content': msg.content,
            'created_at': msg.created_at.isoformat(),
        }

    await sio.emit('new_message', payload, room=code)
    return {'ok': True, 'message': payload}


@sio.event
async def typing(sid, data):
    code = (data or {}).get('code', '').strip().upper()
    is_typing = bool((data or {}).get('is_typing', False))
    session = await sio.get_session(sid)

    if session.get('room_code') == code:
        await sio.emit(
            'user_typing',
            {'username': session['username'], 'is_typing': is_typing},
            room=code,
            skip_sid=sid,
        )