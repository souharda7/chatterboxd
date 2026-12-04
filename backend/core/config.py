import os 

DATABASE_URL = os.getenv(
    'DATATBASE_URL',
    "postgresql+asyncpg://postgres:postgres@localhost:5432/chatdb",
)

SECRET_KEY = os.getenv(
    'SECRET_KEY',
    'TNV3VkfnnkNLNONGIWWO4VOjjjtp30rjetogjo3020rqnflnevsbdffihogjr0bg0secretk_euy12343r2i3qrhioq',
)

ALGORITHM = 'HS256'
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24

FRONTEND_ORIGIN = os.getenv('FRONTEND_ORIGIN', "http://localhost:5173")