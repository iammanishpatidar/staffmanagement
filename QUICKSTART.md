# 🚀 Quick Start - Run with Docker

## ⚡ **Super Fast Start (3 Commands)**

```bash
# 1. Go to project directory
cd /home/arvind/code/my-projects/assesment-ai/SAi

# 2. Copy environment file (if you don't have .env)
cp apps/backend/.env .env

# 3. Start everything! (That's it!)
docker-compose up
```

**Done!** 🎉 Wait ~2 minutes and everything will be running!

---

## 🌐 **Access Your Services**

After `docker-compose up` finishes:

| Service           | URL                                  | Description           |
| ----------------- | ------------------------------------ | --------------------- |
| 📡 **API**        | http://localhost:4000                | Main backend API      |
| 📚 **API Docs**   | http://localhost:4000/api            | Swagger documentation |
| 🔧 **Superadmin** | http://localhost:5000                | Admin API             |
| 🗄️ **Database**   | postgresql://localhost:5432/monorepo | PostgreSQL            |
| 💾 **Redis**      | redis://localhost:6379               | Cache & sessions      |

**Test it:**

```bash
curl http://localhost:4000/health
# Should return: {"status":"ok"}
```

---

## 📋 **Step-by-Step Guide**

### **Step 1: Navigate to Project**

```bash
cd /home/arvind/code/my-projects/assesment-ai/SAi
```

### **Step 2: Prepare Environment File**

```bash
# If you already have apps/backend/.env
cp apps/backend/.env .env

# Or create new one from example
cp apps/backend/.env.example .env

# Edit if needed
nano .env
```

**Important:** Make sure your `.env` has these settings for Docker:

```env
# Use 'db' as hostname (Docker service name)
DATABASE_URL=postgresql://postgres:postgres@db:5432/monorepo?schema=public

# Use 'redis' as hostname (Docker service name)
REDIS_HOST=redis
REDIS_PORT=6379
```

### **Step 3: Start Docker Services**

```bash
# Start in foreground (see logs)
docker-compose up

# OR start in background
docker-compose up -d
```

### **Step 4: Watch the Magic! ✨**

You'll see:

```
🔨 Building images... (first time only)
🗄️  Starting PostgreSQL...
💾 Starting Redis...
📡 Starting API...
   ⏳ Waiting for PostgreSQL...
   ✅ PostgreSQL is ready!
   ⏳ Waiting for Redis...
   ✅ Redis is ready!
   📊 Running database migrations...
   ✅ Migrations completed successfully!
   🚀 Server started on port 4000
🔧 Starting Superadmin...
   🚀 Server started on port 5000
✅ All services running!
```

### **Step 5: Verify Everything Works**

```bash
# Check service status
docker-compose ps

# Test API
curl http://localhost:4000/health

# Test database
docker-compose exec db psql -U postgres -d monorepo -c "SELECT 1;"

# Test Redis
docker-compose exec redis redis-cli ping
```

---

## 🎯 **Common Commands**

### **Starting & Stopping**

```bash
# Start everything
docker-compose up

# Start in background
docker-compose up -d

# Stop everything
docker-compose down

# Stop and remove volumes (fresh start)
docker-compose down -v
```

### **Viewing Logs**

```bash
# All logs
docker-compose logs -f

# Specific service
docker-compose logs -f api
docker-compose logs -f db

# Last 50 lines
docker-compose logs --tail=50 api
```

### **Rebuilding**

```bash
# Rebuild and start
docker-compose up --build

# Rebuild specific service
docker-compose build api
docker-compose up api

# Force rebuild (no cache)
docker-compose build --no-cache
```

### **Managing Services**

```bash
# Restart a service
docker-compose restart api

# Stop a service
docker-compose stop api

# Start a stopped service
docker-compose start api

# Check status
docker-compose ps
```

### **Database Operations**

```bash
# Access database
docker-compose exec db psql -U postgres -d monorepo

# Run migrations (automatic on startup, but can run manually)
docker-compose exec api pnpm --filter api migration:run

# Backup database
docker-compose exec db pg_dump -U postgres monorepo > backup.sql

# Restore database
docker-compose exec -T db psql -U postgres monorepo < backup.sql
```

### **Redis Operations**

```bash
# Access Redis CLI
docker-compose exec redis redis-cli

# Clear cache
docker-compose exec redis redis-cli FLUSHALL

# Check Redis info
docker-compose exec redis redis-cli INFO
```

### **Shell Access**

```bash
# Access API container
docker-compose exec api sh

# Access database
docker-compose exec db sh

# Run commands inside container
docker-compose exec api pnpm --filter api test
```

---

## 🔍 **Troubleshooting**

### **Problem: Port already in use**

**Error:** `Bind for 0.0.0.0:4000 failed: port is already allocated`

**Solution:**

```bash
# Check what's using the port
lsof -i :4000

# Kill the process
kill -9 <PID>

# Or change port in .env
echo "API_PORT=4001" >> .env
docker-compose up
```

### **Problem: Services not starting**

**Check logs:**

```bash
docker-compose logs db
docker-compose logs redis
docker-compose logs api
```

**Common fixes:**

```bash
# Stop everything
docker-compose down

# Remove volumes (fresh start)
docker-compose down -v

# Rebuild and start
docker-compose up --build
```

### **Problem: Database connection failed**

**Solution:**

```bash
# Check if database is running
docker-compose ps db

# Check database logs
docker-compose logs db

# Restart database
docker-compose restart db

# Wait a bit and restart API
sleep 10
docker-compose restart api
```

### **Problem: Migrations not running**

**Manual migration:**

```bash
# Run migrations manually
docker-compose exec api pnpm --filter api migration:run

# Check migration status
docker-compose exec db psql -U postgres -d monorepo -c "\dt"
```

### **Problem: Out of disk space**

**Clean up Docker:**

```bash
# Remove unused containers, networks, images
docker system prune -a

# Remove unused volumes (⚠️ deletes data!)
docker volume prune

# Check disk usage
docker system df
```

---

## 🎓 **Understanding the Startup Process**

### **What Happens When You Run `docker-compose up`**

1. **Build Phase** (first time or after code changes)
   - Builds Docker images from Dockerfile
   - Installs all dependencies
   - Compiles TypeScript code
   - Creates optimized production images

2. **Infrastructure Startup**
   - Starts PostgreSQL container
   - Starts Redis container
   - Waits for health checks to pass

3. **Application Startup**
   - Starts API container
   - Automatically waits for database & Redis
   - **Automatically runs migrations** ✨
   - Starts API server

4. **Superadmin Startup**
   - Starts Superadmin container
   - Waits for all dependencies
   - Starts Superadmin server

5. **Ready!**
   - All services healthy
   - API available at http://localhost:4000
   - Superadmin at http://localhost:5000

---

## 🔧 **Development Workflow**

### **Daily Development**

```bash
# Start services (morning)
docker-compose up -d

# View logs while coding
docker-compose logs -f api

# Restart after code changes
docker-compose restart api

# Stop services (evening)
docker-compose down
```

### **After Code Changes**

```bash
# Rebuild and restart
docker-compose up --build

# Or rebuild specific service
docker-compose build api
docker-compose restart api
```

### **After Database Changes**

```bash
# Create new migration
docker-compose exec api pnpm --filter api migration:create YourMigrationName

# Run migrations
docker-compose exec api pnpm --filter api migration:run

# Or restart API (migrations run automatically)
docker-compose restart api
```

### **Testing**

```bash
# Run tests
docker-compose exec api pnpm test

# Run e2e tests
docker-compose exec api pnpm test:e2e

# Run with coverage
docker-compose exec api pnpm test:cov
```

---

## 📊 **Verification Checklist**

After starting, verify everything:

### **1. Services Running**

```bash
docker-compose ps
```

**Expected:** All services show "Up (healthy)"

### **2. API Health**

```bash
curl http://localhost:4000/health
```

**Expected:** `{"status":"ok"}`

### **3. Database Connected**

```bash
docker-compose exec db psql -U postgres -d monorepo -c "SELECT 1;"
```

**Expected:** Returns `1`

### **4. Redis Connected**

```bash
docker-compose exec redis redis-cli ping
```

**Expected:** `PONG`

### **5. Migrations Ran**

```bash
docker-compose exec db psql -U postgres -d monorepo -c "\dt"
```

**Expected:** Shows all your tables

### **6. No Errors in Logs**

```bash
docker-compose logs api | grep -i error
```

**Expected:** No critical errors

---

## 🎯 **Different Environments**

### **Development** (Default)

```bash
docker-compose up
```

### **Production**

```bash
# Use production script
./scripts/docker-prod.sh
```

### **CI/CD**

```yaml
# .github/workflows/test.yml
- name: Start services
  run: docker-compose up -d

- name: Run tests
  run: docker-compose exec -T api pnpm test
```

---

## 💡 **Pro Tips**

### **1. Use Aliases**

```bash
# Add to ~/.bashrc or ~/.zshrc
alias dcu='docker-compose up'
alias dcd='docker-compose down'
alias dcl='docker-compose logs -f'
alias dcp='docker-compose ps'
alias dcr='docker-compose restart'
```

### **2. Quick Commands**

```bash
# Quick restart
dcr api

# Quick logs
dcl api

# Quick status
dcp
```

### **3. Keep Data Between Restarts**

```bash
# Stop but keep data
docker-compose down

# Stop and remove data (fresh start)
docker-compose down -v
```

### **4. Monitor Resources**

```bash
# Watch resource usage
docker stats

# Watch specific containers
docker stats sai-api sai-superadmin
```

---

## 🚀 **Quick Commands Cheat Sheet**

```bash
# 🔨 BUILD
docker-compose build              # Build all
docker-compose build api          # Build API only
docker-compose build --no-cache   # Fresh build

# ▶️  START
docker-compose up                 # Start (foreground)
docker-compose up -d              # Start (background)
docker-compose up --build         # Build & start

# ⏹️  STOP
docker-compose down               # Stop all
docker-compose down -v            # Stop & remove data
docker-compose stop api           # Stop API only

# 🔄 RESTART
docker-compose restart            # Restart all
docker-compose restart api        # Restart API only

# 📝 LOGS
docker-compose logs -f            # All logs
docker-compose logs -f api        # API logs
docker-compose logs --tail=50     # Last 50 lines

# 📊 STATUS
docker-compose ps                 # Service status
docker stats                      # Resource usage

# 🗄️  DATABASE
docker-compose exec db psql -U postgres -d monorepo
docker-compose exec api pnpm migration:run

# 💾 REDIS
docker-compose exec redis redis-cli
docker-compose exec redis redis-cli FLUSHALL

# 🐚 SHELL
docker-compose exec api sh
docker-compose exec db sh
```

---

## ✅ **Summary**

### **To Run Your Project:**

```bash
cd /home/arvind/code/my-projects/assesment-ai/SAi
cp apps/backend/.env .env  # If needed
docker-compose up
```

### **Wait ~2 minutes and you'll have:**

- ✅ PostgreSQL running
- ✅ Redis running
- ✅ Migrations completed
- ✅ API at http://localhost:4000
- ✅ Superadmin at http://localhost:5000

### **Everything is automatic:**

- ✅ Dependencies installed
- ✅ Database migrations run
- ✅ Services started in correct order
- ✅ Health checks passing

---

## 📚 **More Documentation**

- [README.Docker.md](./README.Docker.md) - Quick overview
- [DOCKER_SETUP.md](./DOCKER_SETUP.md) - Complete guide
- [DOCKER_AUTO_SETUP.md](./DOCKER_AUTO_SETUP.md) - How automatic setup works
- [DOCKERFILE_ARCHITECTURE.md](./DOCKERFILE_ARCHITECTURE.md) - Architecture details

---

**That's it! Your Docker setup is ready to use!** 🎉

Just run `docker-compose up` and start coding! 🚀
