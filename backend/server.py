from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import pandas as pd
import io
import aiofiles
from sqlalchemy import create_engine, text
import json

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
SECRET_KEY = os.environ.get('JWT_SECRET', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

app = FastAPI()
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# ========== Models ==========
class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: User

class DataSource(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    type: str  # csv, excel, database, api, manual, stream
    config: Dict[str, Any] = {}
    status: str = "active"  # active, inactive, error
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    last_synced: Optional[datetime] = None

class DataSourceCreate(BaseModel):
    name: str
    type: str
    config: Dict[str, Any] = {}

class Warehouse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    description: Optional[str] = None
    schema: Dict[str, Any] = {}
    row_count: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class WarehouseCreate(BaseModel):
    name: str
    description: Optional[str] = None
    schema: Dict[str, Any] = {}

class ETLJob(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    source_id: str
    warehouse_id: str
    transform_config: Dict[str, Any] = {}
    schedule: Optional[str] = None
    status: str = "pending"  # pending, running, completed, failed
    last_run: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ETLJobCreate(BaseModel):
    name: str
    source_id: str
    warehouse_id: str
    transform_config: Dict[str, Any] = {}
    schedule: Optional[str] = None

class Query(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    warehouse_id: str
    name: str
    query_text: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class QueryCreate(BaseModel):
    warehouse_id: str
    name: str
    query_text: str

class QueryExecute(BaseModel):
    warehouse_id: str
    filters: Optional[Dict[str, Any]] = None
    limit: int = 100

class Dashboard(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    config: Dict[str, Any] = {}  # Chart configurations
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DashboardCreate(BaseModel):
    name: str
    config: Dict[str, Any] = {}

# ========== Auth Helpers ==========
def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication")
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        return User(**user)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except:
        raise HTTPException(status_code=401, detail="Invalid authentication")

# ========== Auth Routes ==========
@api_router.post("/auth/register", response_model=Token)
async def register(user_data: UserCreate):
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed_password = bcrypt.hashpw(user_data.password.encode(), bcrypt.gensalt())
    
    user = User(
        email=user_data.email,
        name=user_data.name
    )
    
    user_doc = user.model_dump()
    user_doc['password'] = hashed_password.decode()
    user_doc['created_at'] = user_doc['created_at'].isoformat()
    
    await db.users.insert_one(user_doc)
    
    token = create_access_token(data={"sub": user.id})
    return Token(access_token=token, token_type="bearer", user=user)

@api_router.post("/auth/login", response_model=Token)
async def login(login_data: UserLogin):
    user_doc = await db.users.find_one({"email": login_data.email})
    if not user_doc:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not bcrypt.checkpw(login_data.password.encode(), user_doc['password'].encode()):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    user_doc.pop('password')
    if isinstance(user_doc['created_at'], str):
        user_doc['created_at'] = datetime.fromisoformat(user_doc['created_at'])
    
    user = User(**user_doc)
    token = create_access_token(data={"sub": user.id})
    return Token(access_token=token, token_type="bearer", user=user)

# ========== Data Sources Routes ==========
@api_router.post("/sources", response_model=DataSource)
async def create_data_source(source: DataSourceCreate, current_user: User = Depends(get_current_user)):
    data_source = DataSource(user_id=current_user.id, **source.model_dump())
    doc = data_source.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.data_sources.insert_one(doc)
    return data_source

@api_router.get("/sources", response_model=List[DataSource])
async def get_data_sources(current_user: User = Depends(get_current_user)):
    sources = await db.data_sources.find({"user_id": current_user.id}, {"_id": 0}).to_list(1000)
    for source in sources:
        if isinstance(source.get('created_at'), str):
            source['created_at'] = datetime.fromisoformat(source['created_at'])
        if source.get('last_synced') and isinstance(source['last_synced'], str):
            source['last_synced'] = datetime.fromisoformat(source['last_synced'])
    return sources

@api_router.delete("/sources/{source_id}")
async def delete_data_source(source_id: str, current_user: User = Depends(get_current_user)):
    result = await db.data_sources.delete_one({"id": source_id, "user_id": current_user.id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Source not found")
    return {"message": "Source deleted"}

# ========== File Upload Route ==========
@api_router.post("/upload")
async def upload_file(file: UploadFile = File(...), current_user: User = Depends(get_current_user)):
    try:
        content = await file.read()
        
        if file.filename.endswith('.csv'):
            df = pd.read_csv(io.BytesIO(content))
        elif file.filename.endswith(('.xlsx', '.xls')):
            df = pd.read_excel(io.BytesIO(content))
        else:
            raise HTTPException(status_code=400, detail="Unsupported file format")
        
        # Infer schema
        schema = {}
        for col in df.columns:
            dtype = str(df[col].dtype)
            if 'int' in dtype:
                schema[col] = 'integer'
            elif 'float' in dtype:
                schema[col] = 'float'
            elif 'datetime' in dtype:
                schema[col] = 'datetime'
            else:
                schema[col] = 'string'
        
        return {
            "filename": file.filename,
            "rows": len(df),
            "columns": list(df.columns),
            "schema": schema,
            "preview": df.head(5).to_dict(orient='records')
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# ========== Warehouses Routes ==========
@api_router.post("/warehouses", response_model=Warehouse)
async def create_warehouse(warehouse: WarehouseCreate, current_user: User = Depends(get_current_user)):
    wh = Warehouse(user_id=current_user.id, **warehouse.model_dump())
    doc = wh.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.warehouses.insert_one(doc)
    return wh

@api_router.get("/warehouses", response_model=List[Warehouse])
async def get_warehouses(current_user: User = Depends(get_current_user)):
    warehouses = await db.warehouses.find({"user_id": current_user.id}, {"_id": 0}).to_list(1000)
    for wh in warehouses:
        if isinstance(wh.get('created_at'), str):
            wh['created_at'] = datetime.fromisoformat(wh['created_at'])
    return warehouses

@api_router.get("/warehouses/{warehouse_id}", response_model=Warehouse)
async def get_warehouse(warehouse_id: str, current_user: User = Depends(get_current_user)):
    wh = await db.warehouses.find_one({"id": warehouse_id, "user_id": current_user.id}, {"_id": 0})
    if not wh:
        raise HTTPException(status_code=404, detail="Warehouse not found")
    if isinstance(wh.get('created_at'), str):
        wh['created_at'] = datetime.fromisoformat(wh['created_at'])
    return Warehouse(**wh)

@api_router.post("/warehouses/{warehouse_id}/load")
async def load_data_to_warehouse(warehouse_id: str, file: UploadFile = File(...), current_user: User = Depends(get_current_user)):
    try:
        wh = await db.warehouses.find_one({"id": warehouse_id, "user_id": current_user.id})
        if not wh:
            raise HTTPException(status_code=404, detail="Warehouse not found")
        
        content = await file.read()
        if file.filename.endswith('.csv'):
            df = pd.read_csv(io.BytesIO(content))
        elif file.filename.endswith(('.xlsx', '.xls')):
            df = pd.read_excel(io.BytesIO(content))
        else:
            raise HTTPException(status_code=400, detail="Unsupported file format")
        
        # Store data in MongoDB collection specific to this warehouse
        collection_name = f"warehouse_{warehouse_id}"
        records = df.to_dict(orient='records')
        await db[collection_name].insert_many(records)
        
        # Update warehouse row count
        current_count = await db[collection_name].count_documents({})
        await db.warehouses.update_one(
            {"id": warehouse_id},
            {"$set": {"row_count": current_count}}
        )
        
        return {"message": f"Loaded {len(records)} rows", "total_rows": current_count}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# ========== ETL Jobs Routes ==========
@api_router.post("/etl-jobs", response_model=ETLJob)
async def create_etl_job(job: ETLJobCreate, current_user: User = Depends(get_current_user)):
    etl_job = ETLJob(user_id=current_user.id, **job.model_dump())
    doc = etl_job.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.etl_jobs.insert_one(doc)
    return etl_job

@api_router.get("/etl-jobs", response_model=List[ETLJob])
async def get_etl_jobs(current_user: User = Depends(get_current_user)):
    jobs = await db.etl_jobs.find({"user_id": current_user.id}, {"_id": 0}).to_list(1000)
    for job in jobs:
        if isinstance(job.get('created_at'), str):
            job['created_at'] = datetime.fromisoformat(job['created_at'])
        if job.get('last_run') and isinstance(job['last_run'], str):
            job['last_run'] = datetime.fromisoformat(job['last_run'])
    return jobs

# ========== Query Routes ==========
@api_router.post("/queries", response_model=Query)
async def save_query(query: QueryCreate, current_user: User = Depends(get_current_user)):
    q = Query(user_id=current_user.id, **query.model_dump())
    doc = q.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.queries.insert_one(doc)
    return q

@api_router.get("/queries", response_model=List[Query])
async def get_queries(current_user: User = Depends(get_current_user)):
    queries = await db.queries.find({"user_id": current_user.id}, {"_id": 0}).to_list(1000)
    for q in queries:
        if isinstance(q.get('created_at'), str):
            q['created_at'] = datetime.fromisoformat(q['created_at'])
    return queries

@api_router.post("/queries/execute")
async def execute_query(query_exec: QueryExecute, current_user: User = Depends(get_current_user)):
    try:
        collection_name = f"warehouse_{query_exec.warehouse_id}"
        filters = query_exec.filters or {}
        
        cursor = db[collection_name].find(filters).limit(query_exec.limit)
        results = await cursor.to_list(query_exec.limit)
        
        # Remove _id from results
        for result in results:
            result.pop('_id', None)
        
        return {"data": results, "count": len(results)}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# ========== Analytics Routes ==========
@api_router.get("/analytics/{warehouse_id}/aggregate")
async def get_aggregation(warehouse_id: str, field: str, operation: str = "count", current_user: User = Depends(get_current_user)):
    try:
        collection_name = f"warehouse_{warehouse_id}"
        
        if operation == "count":
            pipeline = [
                {"$group": {"_id": f"${field}", "count": {"$sum": 1}}},
                {"$sort": {"count": -1}},
                {"$limit": 20}
            ]
        elif operation == "sum":
            pipeline = [
                {"$group": {"_id": None, "total": {"$sum": f"${field}"}}}
            ]
        elif operation == "avg":
            pipeline = [
                {"$group": {"_id": None, "average": {"$avg": f"${field}"}}}
            ]
        else:
            raise HTTPException(status_code=400, detail="Invalid operation")
        
        results = await db[collection_name].aggregate(pipeline).to_list(100)
        return {"data": results}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

# ========== Dashboards Routes ==========
@api_router.post("/dashboards", response_model=Dashboard)
async def create_dashboard(dashboard: DashboardCreate, current_user: User = Depends(get_current_user)):
    dash = Dashboard(user_id=current_user.id, **dashboard.model_dump())
    doc = dash.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.dashboards.insert_one(doc)
    return dash

@api_router.get("/dashboards", response_model=List[Dashboard])
async def get_dashboards(current_user: User = Depends(get_current_user)):
    dashboards = await db.dashboards.find({"user_id": current_user.id}, {"_id": 0}).to_list(1000)
    for dash in dashboards:
        if isinstance(dash.get('created_at'), str):
            dash['created_at'] = datetime.fromisoformat(dash['created_at'])
    return dashboards

# ========== Stats Route ==========
@api_router.get("/stats")
async def get_stats(current_user: User = Depends(get_current_user)):
    sources_count = await db.data_sources.count_documents({"user_id": current_user.id})
    warehouses_count = await db.warehouses.count_documents({"user_id": current_user.id})
    etl_jobs_count = await db.etl_jobs.count_documents({"user_id": current_user.id})
    queries_count = await db.queries.count_documents({"user_id": current_user.id})
    
    return {
        "sources": sources_count,
        "warehouses": warehouses_count,
        "etl_jobs": etl_jobs_count,
        "queries": queries_count
    }

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()