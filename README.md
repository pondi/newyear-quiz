# Simple Quiz Module

A lightweight quiz application with mobile-optimized contestant interface and gamemaster dashboard. Built with Node.js + Express backend, SQLite database, and vanilla JavaScript frontend. Ready to deploy to Kubernetes.

## Quick Start

```bash
# 1. Configure (copy and edit with your domain/namespace)
cp config.env.example config.env

# 2. Deploy to Kubernetes
./deploy.sh
```

The script pulls the pre-built image from `pondi/quiz:latest` and deploys to your cluster.

## Commands

```bash
./deploy.sh               # Deploy application
./deploy.sh status        # Show deployment status
./deploy.sh logs          # View logs (follow mode)
./deploy.sh restart       # Restart application
./deploy.sh backup        # Backup database
./deploy.sh reset-db      # Reset database (deletes all data)
./deploy.sh update-questions  # Update questions from data/questions.json
./deploy.sh build         # Build Docker image only
./deploy.sh push          # Push Docker image to registry
```

## Access

- **Contestants**: `https://your-domain.com/`
- **Gamemaster**: `https://your-domain.com/gamemaster.html` (basic auth protected)

## Build Your Own

To build and push your own image, edit `config.env`:

```bash
REGISTRY=your-registry
SKIP_BUILD=false
SKIP_PUSH=false
```

Then run `./deploy.sh`
