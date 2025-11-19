# 🚀 SAi Backend - Docker Quick Start

## ⚡ One-Command Setup

```bash
# Copy environment file
cp apps/backend/.env.example apps/backend/.env

# Start everything
./scripts/docker-dev.sh
```

**That's it!** 🎉 Your entire backend is now running!

---

## 🌐 Access Your Services

| Service           | URL                                  | Credentials            |
| ----------------- | ------------------------------------ | ---------------------- |
| 📡 **API**        | http://localhost:4000                | -                      |
| 📚 **API Docs**   | http://localhost:4000/api            | Interactive Swagger UI |
| 🔧 **Superadmin** | http://localhost:5000                | -                      |
| 🗄️ **PostgreSQL** | postgresql://localhost:5432/monorepo | `postgres / postgres`  |
| 💾 **Redis**      | redis://localhost:6379               | No password            |

---

## 📦 What's Included

Your Docker setup includes:

✅ **PostgreSQL 16** - Production database  
✅ **Redis 7** - Caching & session storage  
✅ **API Backend** - Main application (NestJS)  
✅ **Superadmin API** - Admin interface  
✅ **Automatic Migrations** - Database setup  
✅ **Health Checks** - Service monitoring  
✅ **Data Persistence** - Volumes for data

---

## 🔧 Common Commands

### Start/Stop

```bash
# Start all services
docker-compose up -d

# Stop all services
docker-compose down

# Restart a specific service
docker-compose restart api
```

### View Logs

```bash
# All logs
docker-compose logs -f

# Specific service
docker-compose logs -f api
docker-compose logs -f db
```

### Database

```bash
# Access PostgreSQL
docker-compose exec db psql -U postgres -d monorepo

# Run migrations
docker-compose --profile migration run --rm migration

# Backup database
docker-compose exec db pg_dump -U postgres monorepo > backup.sql
```

### Redis

```bash
# Access Redis CLI
docker-compose exec redis redis-cli

# Clear cache
docker-compose exec redis redis-cli FLUSHALL
```

---

## 🐛 Troubleshooting

### Services won't start?

```bash
# Check status
docker-compose ps

# View logs
docker-compose logs

# Restart everything
docker-compose down
docker-compose up -d
```

### Port already in use?

```bash
# Change ports in .env
API_PORT=4001
POSTGRES_PORT=5433
REDIS_PORT=6380
```

### Database issues?

```bash
# Reset everything (⚠️ deletes data!)
docker-compose down -v
./scripts/docker-dev.sh
```

---

## 📖 Full Documentation

For detailed documentation, see [DOCKER_SETUP.md](./DOCKER_SETUP.md)

---

## ✅ Quick Test

Verify everything is working:

```bash
# Test API
curl http://localhost:4000/health

# Test database
docker-compose exec db psql -U postgres -d monorepo -c "SELECT 1;"

# Test Redis
docker-compose exec redis redis-cli ping

# Check all services
docker-compose ps
```

All should return success! ✅

---

## 🚀 Production Deployment

```bash
# Use production script
./scripts/docker-prod.sh
```

⚠️ **Before production:**

- Change all passwords in `.env`
- Set strong `JWT_SECRET` and `SESSION_SECRET`
- Set up SSL/TLS
- Configure firewall rules

---

## 📚 Learn More

- [Docker Setup Guide](./DOCKER_SETUP.md) - Complete documentation
- [API Documentation](http://localhost:4000/api) - Swagger UI
- [Docker Docs](https://docs.docker.com/)

---

## 🆘 Need Help?

1. Check logs: `docker-compose logs -f`
2. See [DOCKER_SETUP.md](./DOCKER_SETUP.md) troubleshooting section
3. Open an issue on GitHub

---

**Happy Coding! 🎉**
