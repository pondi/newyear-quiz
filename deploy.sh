#!/bin/bash

# Simple Quiz Module - Deployment & Management Script
# Usage: ./deploy.sh [command] [options]
# Commands:
#   (no command)  - Deploy application (default)
#   status        - Show deployment status
#   logs          - View application logs
#   restart       - Restart application
#   backup        - Backup database
#   reset-db      - Reset database (WARNING: deletes all data)
#   update-questions - Update questions from data/questions.json
#   build         - Build Docker image only
#   push          - Push Docker image to registry

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Load configuration from config.env if it exists
if [ -f config.env ]; then
    source config.env
fi

# Default Configuration (can be overridden by config.env or environment variables)
REGISTRY=${REGISTRY:-pondi}
IMAGE_NAME=${IMAGE_NAME:-quiz}
VERSION=${VERSION:-latest}
NAMESPACE=${NAMESPACE:-quiz}
DOMAIN=${DOMAIN:-quiz.example.com}
GAMEMASTER_USER=${GAMEMASTER_USER:-admin}
GAMEMASTER_PASSWORD=${GAMEMASTER_PASSWORD:-changeme}

# Parse command line arguments
COMMAND=${1:-deploy}

# Deployment Options - Default to SKIP (pull pre-built image)
SKIP_BUILD=${SKIP_BUILD:-true}
SKIP_PUSH=${SKIP_PUSH:-true}
SKIP_DEPLOY=${SKIP_DEPLOY:-false}

# ============================================================================
# COMMAND HANDLERS
# ============================================================================

case "$COMMAND" in
    status)
        echo -e "${BLUE}=== Quiz Application Status ===${NC}"
        echo -e "Namespace: ${GREEN}$NAMESPACE${NC}"
        echo ""
        echo "=== Pods ==="
        kubectl get pods -l app=quiz -n $NAMESPACE
        echo ""
        echo "=== Services ==="
        kubectl get svc quiz-service -n $NAMESPACE 2>/dev/null || echo "Service not found"
        echo ""
        echo "=== Ingress ==="
        kubectl get ingress -l app=quiz -n $NAMESPACE 2>/dev/null || echo "Ingress not found"
        echo ""
        echo "=== PVC ==="
        kubectl get pvc quiz-db-pvc -n $NAMESPACE 2>/dev/null || echo "PVC not found"
        exit 0
        ;;

    logs)
        echo -e "${BLUE}=== Viewing logs (Ctrl+C to exit) ===${NC}"
        kubectl logs -l app=quiz -n $NAMESPACE -f --tail=100
        exit 0
        ;;

    restart)
        echo -e "${YELLOW}🔄 Restarting quiz application...${NC}"
        kubectl rollout restart deployment/quiz-app -n $NAMESPACE
        echo "Waiting for rollout to complete..."
        kubectl rollout status deployment/quiz-app -n $NAMESPACE
        echo -e "${GREEN}✓ Restart complete!${NC}"
        exit 0
        ;;

    backup)
        BACKUP_DIR="./backups"
        TIMESTAMP=$(date +%Y%m%d-%H%M%S)
        BACKUP_FILE="${BACKUP_DIR}/quiz-db-${TIMESTAMP}.db"

        mkdir -p ${BACKUP_DIR}

        echo -e "${YELLOW}→ Finding quiz pod...${NC}"
        POD_NAME=$(kubectl get pod -l app=quiz -n $NAMESPACE -o jsonpath='{.items[0].metadata.name}')

        if [ -z "$POD_NAME" ]; then
            echo -e "${RED}Error: No quiz pod found in namespace $NAMESPACE${NC}"
            exit 1
        fi

        echo -e "${YELLOW}→ Backing up database from pod: ${POD_NAME}${NC}"
        kubectl cp $NAMESPACE/${POD_NAME}:/app/data/db/quiz.db ${BACKUP_FILE}

        SIZE=$(du -h ${BACKUP_FILE} | cut -f1)
        echo ""
        echo -e "${GREEN}✓ Database backed up successfully!${NC}"
        echo -e "Backup file: ${GREEN}${BACKUP_FILE}${NC}"
        echo -e "Size: ${SIZE}"
        exit 0
        ;;

    reset-db)
        echo -e "${RED}========================================${NC}"
        echo -e "${RED}⚠️  DATABASE RESET WARNING${NC}"
        echo -e "${RED}========================================${NC}"
        echo ""
        echo -e "${YELLOW}This will permanently delete:${NC}"
        echo "  - All contestant registrations"
        echo "  - All quiz answers"
        echo "  - All scoring data"
        echo ""
        echo -e "${RED}This action CANNOT be undone!${NC}"
        echo ""
        read -p "Are you sure you want to reset the database? (type 'yes' to confirm): " confirm

        if [ "$confirm" != "yes" ]; then
            echo "Aborted."
            exit 0
        fi

        echo ""
        echo -e "${YELLOW}→ Scaling down deployment...${NC}"
        kubectl scale deployment/quiz-app --replicas=0 -n $NAMESPACE

        echo "Waiting for pod to terminate..."
        kubectl wait --for=delete pod -l app=quiz -n $NAMESPACE --timeout=60s 2>/dev/null || true

        echo ""
        echo -e "${YELLOW}→ Deleting database file...${NC}"

        kubectl run quiz-db-reset --rm -i --restart=Never \
          --image=alpine:latest \
          --overrides='{
  "spec": {
    "containers": [{
      "name": "quiz-db-reset",
      "image": "alpine:latest",
      "command": ["sh", "-c", "rm -f /data/quiz.db /data/quiz.db-shm /data/quiz.db-wal && echo Database files deleted"],
      "volumeMounts": [{
        "name": "db-storage",
        "mountPath": "/data"
      }]
    }],
    "volumes": [{
      "name": "db-storage",
      "persistentVolumeClaim": {
        "claimName": "quiz-db-pvc"
      }
    }]
  }
}' \
          -n $NAMESPACE

        echo ""
        echo -e "${YELLOW}→ Scaling deployment back up...${NC}"
        kubectl scale deployment/quiz-app --replicas=1 -n $NAMESPACE

        echo "Waiting for pod to be ready..."
        kubectl wait --for=condition=ready pod -l app=quiz -n $NAMESPACE --timeout=60s

        echo ""
        echo -e "${GREEN}========================================${NC}"
        echo -e "${GREEN}✓ Database reset complete!${NC}"
        echo -e "${GREEN}========================================${NC}"
        exit 0
        ;;

    update-questions)
        echo -e "${YELLOW}📝 Updating questions ConfigMap...${NC}"

        kubectl create configmap quiz-questions \
            --from-file=questions.json=./data/questions.json \
            -n $NAMESPACE \
            --dry-run=client -o yaml | kubectl apply -f -

        echo -e "${YELLOW}🔄 Restarting deployment to pick up changes...${NC}"
        kubectl rollout restart deployment/quiz-app -n $NAMESPACE

        echo "Waiting for rollout to complete..."
        kubectl rollout status deployment/quiz-app -n $NAMESPACE

        echo -e "${GREEN}✓ Questions updated successfully!${NC}"
        exit 0
        ;;

    build)
        SKIP_DEPLOY=true
        SKIP_PUSH=true
        SKIP_BUILD=false
        # Continue to deployment section which handles build
        ;;

    push)
        SKIP_DEPLOY=true
        SKIP_BUILD=true
        SKIP_PUSH=false
        # Continue to deployment section which handles push
        ;;

    deploy)
        # Continue to deployment section
        ;;

    *)
        echo -e "${RED}Unknown command: $COMMAND${NC}"
        echo ""
        echo "Usage: ./deploy.sh [command]"
        echo ""
        echo "Commands:"
        echo "  deploy           Deploy application (default)"
        echo "  status           Show deployment status"
        echo "  logs             View application logs"
        echo "  restart          Restart application"
        echo "  backup           Backup database"
        echo "  reset-db         Reset database (deletes all data)"
        echo "  update-questions Update questions ConfigMap"
        echo "  build            Build Docker image only"
        echo "  push             Push Docker image to registry"
        exit 1
        ;;
esac

# ============================================================================
# DEPLOYMENT LOGIC (for deploy, build, push commands)
# ============================================================================

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}Quiz Module Deployment${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""
echo -e "Image:       ${GREEN}${REGISTRY}/${IMAGE_NAME}:${VERSION}${NC}"
echo -e "Domain:      ${GREEN}${DOMAIN}${NC}"
echo -e "Namespace:   ${GREEN}${NAMESPACE}${NC}"
echo -e "Build:       ${GREEN}$([ "$SKIP_BUILD" = true ] && echo "Skip (pull from registry)" || echo "Build from source")${NC}"
echo ""

# Function to print section headers
print_section() {
    echo ""
    echo -e "${YELLOW}→ $1${NC}"
    echo "----------------------------------------"
}

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check prerequisites
print_section "Checking prerequisites"

if ! command_exists docker; then
    echo -e "${RED}✗ Docker not found. Please install Docker.${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Docker installed${NC}"

if ! command_exists kubectl; then
    echo -e "${RED}✗ kubectl not found. Please install kubectl.${NC}"
    exit 1
fi
echo -e "${GREEN}✓ kubectl installed${NC}"

# Check kubectl connection
if ! kubectl cluster-info &>/dev/null; then
    echo -e "${RED}✗ Cannot connect to Kubernetes cluster${NC}"
    echo "Please configure kubectl to connect to your DigitalOcean cluster"
    exit 1
fi
echo -e "${GREEN}✓ Connected to Kubernetes cluster${NC}"

# Build Docker image
if [ "$SKIP_BUILD" = false ]; then
    print_section "Building Docker image"

    echo "Building ${REGISTRY}/${IMAGE_NAME}:${VERSION} for linux/amd64..."

    # Build for linux/amd64 (required for DigitalOcean Kubernetes)
    docker buildx build \
        --platform linux/amd64 \
        -t ${REGISTRY}/${IMAGE_NAME}:${VERSION} \
        --load \
        .

    # Also tag as latest
    if [ "$VERSION" != "latest" ]; then
        docker tag ${REGISTRY}/${IMAGE_NAME}:${VERSION} ${REGISTRY}/${IMAGE_NAME}:latest
    fi

    echo -e "${GREEN}✓ Docker image built successfully for linux/amd64${NC}"
else
    echo -e "${YELLOW}Skipping build (SKIP_BUILD=true)${NC}"
fi

# Push to Docker Hub
if [ "$SKIP_PUSH" = false ]; then
    print_section "Pushing to Docker Hub"

    # Check if logged in to Docker Hub
    if ! docker info 2>&1 | grep -q "Username: ${REGISTRY}"; then
        echo "Please login to Docker Hub:"
        docker login
    fi

    echo "Pushing ${REGISTRY}/${IMAGE_NAME}:${VERSION}..."
    docker push ${REGISTRY}/${IMAGE_NAME}:${VERSION}

    if [ "$VERSION" != "latest" ]; then
        echo "Pushing ${REGISTRY}/${IMAGE_NAME}:latest..."
        docker push ${REGISTRY}/${IMAGE_NAME}:latest
    fi

    echo -e "${GREEN}✓ Image pushed successfully${NC}"
else
    echo -e "${YELLOW}Skipping push (SKIP_PUSH=true)${NC}"
fi

# Deploy to Kubernetes
if [ "$SKIP_DEPLOY" = false ]; then
    print_section "Deploying to Kubernetes"

    # Check if namespace exists
    if ! kubectl get namespace $NAMESPACE &>/dev/null; then
        echo "Creating namespace ${NAMESPACE}..."
        kubectl create namespace $NAMESPACE
    fi

    # Set namespace context
    kubectl config set-context --current --namespace=$NAMESPACE

    # Create or update ConfigMap
    print_section "Creating ConfigMap for questions"
    if kubectl get configmap quiz-questions -n $NAMESPACE &>/dev/null; then
        echo "Updating existing ConfigMap..."
        kubectl create configmap quiz-questions \
            --from-file=questions.json=./data/questions.json \
            -n $NAMESPACE \
            --dry-run=client -o yaml | kubectl apply -f -
    else
        echo "Creating new ConfigMap..."
        kubectl create configmap quiz-questions \
            --from-file=questions.json=./data/questions.json \
            -n $NAMESPACE
    fi
    echo -e "${GREEN}✓ ConfigMap ready${NC}"

    # Create secrets if they don't exist
    print_section "Setting up secrets"

    # Session secret
    if kubectl get secret quiz-secrets -n $NAMESPACE &>/dev/null; then
        echo -e "${YELLOW}! Secret quiz-secrets already exists (skipping)${NC}"
    else
        echo "Generating session secret..."
        SESSION_SECRET=$(openssl rand -hex 32)
        kubectl create secret generic quiz-secrets \
            --from-literal=session-secret=$SESSION_SECRET \
            -n $NAMESPACE
        echo -e "${GREEN}✓ Session secret created${NC}"
    fi

    # Basic auth secret for gamemaster
    if kubectl get secret quiz-gamemaster-auth -n $NAMESPACE &>/dev/null; then
        echo -e "${YELLOW}! Secret quiz-gamemaster-auth already exists (skipping)${NC}"
    else
        echo "Creating gamemaster basic auth..."
        # Generate htpasswd hash
        HTPASSWD_HASH=$(htpasswd -nb "$GAMEMASTER_USER" "$GAMEMASTER_PASSWORD")
        kubectl create secret generic quiz-gamemaster-auth -n $NAMESPACE \
            --from-literal="auth=$HTPASSWD_HASH"
        echo -e "${GREEN}✓ Gamemaster auth created (user: $GAMEMASTER_USER)${NC}"
    fi

    # Apply Kubernetes manifests with variable substitution
    print_section "Applying Kubernetes manifests"

    # Function to apply manifest with variable substitution
    apply_manifest() {
        local file=$1
        echo "Applying $(basename $file)..."
        sed -e "s/NAMESPACE_PLACEHOLDER/${NAMESPACE}/g" \
            -e "s/DOMAIN_PLACEHOLDER/${DOMAIN}/g" \
            "$file" | kubectl apply -f -
    }

    # Apply in order
    apply_manifest k8s/pvc.yaml

    # Wait for PVC to be bound
    echo "Waiting for PVC to be bound..."
    kubectl wait --for=jsonpath='{.status.phase}'=Bound pvc/quiz-db-pvc -n $NAMESPACE --timeout=60s || true
    echo -e "${GREEN}✓ PVC ready${NC}"

    apply_manifest k8s/deployment.yaml
    apply_manifest k8s/service.yaml
    apply_manifest k8s/ingress.yaml

    echo -e "${GREEN}✓ Kubernetes resources applied${NC}"

    # Wait for deployment
    print_section "Waiting for deployment to be ready"
    echo "This may take a minute..."
    kubectl rollout status deployment/quiz-app -n $NAMESPACE --timeout=300s

    echo -e "${GREEN}✓ Deployment ready${NC}"

else
    echo -e "${YELLOW}Skipping deployment (SKIP_DEPLOY=true)${NC}"
fi

# Show status
print_section "Deployment Status"

echo ""
echo "Pods:"
kubectl get pods -l app=quiz -n $NAMESPACE

echo ""
echo "Services:"
kubectl get svc quiz-service -n $NAMESPACE

echo ""
echo "Ingress:"
kubectl get ingress -l app=quiz -n $NAMESPACE

echo ""
echo "PVC:"
kubectl get pvc quiz-db-pvc -n $NAMESPACE

# Final instructions
print_section "Deployment Complete!"

echo ""
echo -e "${GREEN}Your quiz application should now be accessible at:${NC}"
echo -e "${BLUE}https://${DOMAIN}${NC}"
echo ""
echo -e "${GREEN}Gamemaster dashboard:${NC}"
echo -e "${BLUE}https://${DOMAIN}/gamemaster.html${NC}"
echo ""
echo -e "${YELLOW}Note: If you just set up the Ingress, it may take a few minutes for:${NC}"
echo "  - DNS propagation (ensure ${DOMAIN} points to your LoadBalancer IP)"
echo "  - TLS certificate generation (cert-manager)"
echo ""
echo "To check Ingress IP address:"
echo "  kubectl get ingress -l app=quiz -n $NAMESPACE"
echo ""
echo "To view logs:"
echo "  kubectl logs -l app=quiz -n $NAMESPACE -f"
echo ""
echo "To check certificate status:"
echo "  kubectl get certificate -n $NAMESPACE"
echo ""
echo -e "${YELLOW}Security: Gamemaster page is protected with Basic Auth${NC}"
echo "  Username: ${GAMEMASTER_USER}"
echo "  Password: ${GAMEMASTER_PASSWORD}"
echo ""
