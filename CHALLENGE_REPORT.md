# DevOps Challenge Report

## Table of Contents

1. [Overview](#overview)
2. [Docker Image Design](#docker-image-design)
3. [MongoDB Initialization Strategy](#mongodb-initialization-strategy)
4. [Docker Compose Setup](#docker-compose-setup)
5. [CI/CD Pipeline](#cicd-pipeline)
6. [Terraform Infrastructure](#terraform-infrastructure)
7. [Kubernetes Architecture](#kubernetes-architecture)
8. [Monitoring Approach](#monitoring-approach)
9. [Commands Reference](#commands-reference)
10. [Security Considerations](#security-considerations)

---

## Overview

This document describes the complete DevOps solution for the NestJS Browser Info Logger application. The solution includes containerization, local orchestration, CI/CD automation, infrastructure as code (Terraform), Kubernetes deployment, and monitoring capabilities.

**Technology Stack:**
- **Framework:** NestJS
- **Runtime:** Node.js 22
- **Package Manager:** pnpm
- **Database:** MongoDB 7.0
- **Cloud Provider:** Google Cloud Platform (GCP)
- **Container Orchestration:** Kubernetes (GKE)
- **Infrastructure as Code:** Terraform
- **CI/CD:** GitHub Actions

---

## Docker Image Design

### Multi-Stage Build

The Dockerfile uses a **multi-stage build** approach to create an efficient, secure production image:

**Stage 1: Builder**
- Base image: `node:22-alpine` (lightweight Alpine Linux)
- Installs pnpm via corepack
- Copies `package.json` and `pnpm-lock.yaml` for dependency caching
- Installs all dependencies (including dev dependencies)
- Copies source code and builds the application
- Prunes dev dependencies to reduce final image size

**Stage 2: Runtime**
- Base image: `node:22-alpine` (fresh, minimal image)
- Creates `/app` directory with proper ownership
- Runs as **non-root user** (`node` user, UID 1000)
- Copies only compiled `dist/` and production `node_modules/` from builder
- Sets environment variables for production
- Exposes port 3000
- Includes healthcheck for container orchestration

### Security Features

- **Non-root user:** Container runs as `node` user (UID 1000)
- **Minimal base image:** Alpine Linux reduces attack surface
- **No dev dependencies:** Production image excludes development tools
- **Healthcheck:** Built-in health monitoring endpoint
- **Proper file ownership:** All files owned by non-root user

### Image Size Optimization

- Multi-stage build eliminates build tools from final image
- Alpine Linux base (~5MB vs ~150MB for standard Node image)
- Dependency pruning removes unnecessary packages
- Layer caching optimizes rebuild times

---

## MongoDB Initialization Strategy

### Local Development (Docker Compose)

MongoDB initialization is handled automatically via Docker's entrypoint mechanism:

1. **Init Script Location:** `init_scripts/mongo-init.js`
2. **Volume Mount:** Script is mounted to `/docker-entrypoint-initdb.d/` in the MongoDB container
3. **Automatic Execution:** MongoDB's official image automatically executes any `.js` or `.sh` files in this directory on first startup
4. **Database Created:** Script creates `tech_challenge` database and `visits` collection with sample data

**Configuration:**
- Database name: `tech_challenge`
- Root username: Configurable via `MONGO_ROOT_USERNAME` env var (default: `admin`)
- Root password: Configurable via `MONGO_ROOT_PASSWORD` env var (default: `changeme`)

### Kubernetes Deployment

For Kubernetes, initialization is handled via **ConfigMap**:

1. **Init Script as ConfigMap:** `k8s/mongo-init-configmap.yaml` contains the initialization script
2. **Volume Mount:** ConfigMap is mounted to `/docker-entrypoint-initdb.d/` in the MongoDB pod
3. **Automatic Execution:** Same mechanism as local - MongoDB executes scripts on first startup
4. **Persistent Storage:** Uses PersistentVolumeClaim to ensure data persists across pod restarts

**Alternative Approaches Considered:**
- **Init Container:** Could use a Job or InitContainer, but MongoDB's built-in mechanism is simpler
- **Manual Execution:** Less automated, requires manual intervention
- **Helm Charts:** Could use MongoDB Helm chart with init scripts, but keeping it simple for this challenge

---

## Docker Compose Setup

### Architecture

The `docker-compose.yml` defines two services:

1. **MongoDB Service**
   - Image: `mongo:7.0`
   - Port: 27017 (exposed to host)
   - Persistent volume: `mongodb_data`
   - Health checks: MongoDB ping command
   - Init script: Mounted from `init_scripts/mongo-init.js`

2. **Application Service**
   - Built from local Dockerfile
   - Port: 3000 (configurable via `APP_PORT` env var)
   - Depends on MongoDB (waits for health check)
   - Health checks: HTTP GET to `/health` endpoint
   - Environment: MongoDB connection string via `MONGODB_URI`

### Network Configuration

- **Bridge Network:** `app-network` connects both services
- **Service Discovery:** Services can communicate via service names (`mongodb`, `app`)

### Environment Variables

Create a `.env` file in the repo root (not committed to Git):

```bash
MONGO_ROOT_USERNAME=admin
MONGO_ROOT_PASSWORD=changeme
APP_PORT=3000
```

### Usage

```bash
# Build and start all services
docker compose up --build

# Start in detached mode
docker compose up -d --build

# View logs
docker compose logs -f

# Stop services
docker compose down

# Stop and remove volumes
docker compose down -v
```

---

## CI/CD Pipeline

### GitHub Actions Workflow

Location: `.github/workflows/ci.yml`

### Pipeline Stages

1. **Checkout Code**
   - Uses `actions/checkout@v4`

2. **Setup Node.js**
   - Installs Node.js 22
   - Uses `actions/setup-node@v4`

3. **Setup pnpm**
   - Installs latest pnpm
   - Uses `pnpm/action-setup@v4`

4. **Cache Dependencies**
   - Caches pnpm store directory
   - Uses cache key based on `pnpm-lock.yaml` hash
   - Speeds up subsequent runs

5. **Install Dependencies**
   - Runs `pnpm install --frozen-lockfile`
   - Ensures reproducible builds

6. **Run Linter**
   - Executes `pnpm lint`
   - Catches code quality issues early

7. **Run Tests**
   - Executes `pnpm test`
   - Validates application functionality

8. **Build Application**
   - Runs `pnpm build`
   - Compiles TypeScript to JavaScript

9. **Build Docker Image**
   - Uses Docker Buildx for advanced build features
   - Builds image to validate Dockerfile
   - Uses GitHub Actions cache for layer caching
   - Does not push (can be extended for CD)

### Triggers

- Push to `main` or `develop` branches
- Pull requests to `main` or `develop` branches

### Future Enhancements

- **CD Pipeline:** Push images to GCR/Artifact Registry
- **Deploy to Staging:** Automatic deployment on merge to `develop`
- **Deploy to Production:** Manual approval workflow for `main`
- **Security Scanning:** Scan Docker images for vulnerabilities
- **Integration Tests:** Run E2E tests in CI environment

---

## Terraform Infrastructure

### Project Structure

```
infra/terraform/
├── providers.tf      # Provider configuration
├── variables.tf      # Input variables
├── main.tf           # Main infrastructure resources
├── outputs.tf       # Output values
└── key.json         # Service account key (local only, gitignored)
```

### Resources Provisioned

1. **Google Cloud APIs**
   - Compute Engine API
   - Kubernetes Engine API
   - IAM API

2. **VPC Network**
   - Name: `tech-challenge-vpc`
   - Custom subnet mode (no auto-created subnets)
   - Private Google Access enabled

3. **Subnet**
   - Name: `tech-challenge-subnet`
   - CIDR: `10.0.0.0/24`
   - Region: `europe-west1`

4. **GKE Cluster**
   - Name: `tech-challenge-cluster`
   - Region: `europe-west1`
   - Network policy enabled
   - Workload Identity enabled
   - Vertical Pod Autoscaling enabled
   - Horizontal Pod Autoscaling enabled
   - HTTP Load Balancing enabled

5. **Node Pool**
   - Name: `default-pool`
   - Machine type: `e2-medium` (2 vCPU, 4GB RAM)
   - Node count: 2 (autoscaling: 1-3 nodes)
   - Auto-repair and auto-upgrade enabled
   - Service account: `terraform-sa@tech-challenge-bizaway.iam.gserviceaccount.com`

### Authentication

Terraform authenticates using a service account key file:
- **Key file:** `infra/terraform/key.json` (local only, never committed)
- **Service account:** `terraform-sa@tech-challenge-bizaway.iam.gserviceaccount.com`
- **Provider configuration:** Uses `credentials = file("${path.module}/key.json")`

### Variables

Key variables (with defaults):
- `project_id`: `tech-challenge-bizaway`
- `region`: `europe-west1`
- `zone`: `europe-west1-b`
- `cluster_name`: `tech-challenge-cluster`
- `machine_type`: `e2-medium`
- `node_count`: `2`
- `min_node_count`: `1`
- `max_node_count`: `3`

### Outputs

- `cluster_name`: GKE cluster name
- `cluster_endpoint`: Cluster API endpoint (sensitive)
- `cluster_ca_certificate`: CA certificate (sensitive)
- `network_name`: VPC network name
- `subnet_name`: Subnet name
- `get_credentials_command`: Command to get cluster credentials

---

## Kubernetes Architecture

### Namespace

- **Name:** `challenge`
- **Purpose:** Isolates all application resources

### MongoDB Deployment

**Components:**
- **Deployment:** `mongodb` (1 replica)
- **Service:** `mongodb` (ClusterIP)
- **PVC:** `mongodb-pvc` (10Gi persistent storage)
- **ConfigMap:** `mongodb-config` (non-sensitive config)
- **ConfigMap:** `mongodb-init-script` (initialization script)
- **Secret:** `mongodb-secret` (credentials)

**Features:**
- **Resource Limits:** 512Mi memory, 500m CPU
- **Resource Requests:** 256Mi memory, 250m CPU
- **Liveness Probe:** MongoDB ping command
- **Readiness Probe:** MongoDB ping command
- **Security Context:** Runs as UID 999 (MongoDB user)
- **Non-root:** `runAsNonRoot: true`
- **Init Script:** Automatically executed on first startup

### Application Deployment

**Components:**
- **Deployment:** `tech-challenge-app` (2 replicas)
- **Service:** `tech-challenge-app` (LoadBalancer)
- **ConfigMap:** `app-config` (non-sensitive config)
- **Secret:** `app-secret` (MongoDB connection string)

**Features:**
- **Resource Limits:** 256Mi memory, 200m CPU
- **Resource Requests:** 128Mi memory, 100m CPU
- **Liveness Probe:** HTTP GET `/health` endpoint
- **Readiness Probe:** HTTP GET `/health` endpoint
- **Security Context:** Runs as UID 1000 (node user)
- **Non-root:** `runAsNonRoot: true`
- **Prometheus Annotations:** Scraping enabled on `/metrics`
- **Replicas:** 2 (for high availability)

### Service Monitor

- **Resource:** `ServiceMonitor` (Prometheus Operator)
- **Purpose:** Configures Prometheus to scrape metrics
- **Endpoint:** `/metrics` on port 3000
- **Interval:** 30 seconds

### Best Practices Applied

1. **Resource Management:** Requests and limits defined for all containers
2. **Health Checks:** Liveness and readiness probes configured
3. **Security:** Non-root users, dropped capabilities, read-only filesystem where possible
4. **High Availability:** Multiple replicas, persistent storage
5. **Secrets Management:** Sensitive data in Secrets (should use external secrets in production)
6. **Configuration:** Non-sensitive config in ConfigMaps
7. **Service Discovery:** Services use DNS names for communication
8. **Monitoring:** Prometheus annotations for metrics scraping

---

## Monitoring Approach

### Metrics Endpoint

The application exposes Prometheus metrics at `/metrics`:

**Metrics Collected:**
- `http_request_duration_seconds`: Histogram of HTTP request durations
- `http_requests_total`: Counter of total HTTP requests
- `http_errors_total`: Counter of HTTP errors (4xx, 5xx)
- Default Node.js metrics (CPU, memory, event loop, etc.)

**Implementation:**
- Uses `prom-client` library
- Metrics service records request duration and status codes
- Metrics controller exposes `/metrics` endpoint with proper content type

### Health Check Endpoint

The application exposes a health check at `/health`:

**Response Format:**
```json
{
  "status": "healthy" | "unhealthy",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "database": {
    "status": "connected" | "disconnected",
    "readyState": 1
  }
}
```

**Implementation:**
- Checks MongoDB connection status
- Returns HTTP 200 if healthy, non-200 if unhealthy
- Used by Kubernetes liveness and readiness probes

### Prometheus Integration

**Kubernetes:**
- ServiceMonitor resource configures Prometheus scraping
- Pod annotations indicate metrics endpoint
- Prometheus scrapes `/metrics` every 30 seconds

**Local Development:**
- Metrics available at `http://localhost:3000/metrics`
- Can be scraped by local Prometheus instance

### Grafana Dashboard

**Recommended Panels:**

1. **Request Rate**
   - Query: `rate(http_requests_total[5m])`
   - Visualization: Graph
   - Shows requests per second

2. **Request Latency (p50, p95, p99)**
   - Query: `histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))`
   - Visualization: Graph
   - Shows response time percentiles

3. **Error Rate**
   - Query: `rate(http_errors_total[5m])`
   - Visualization: Graph
   - Shows errors per second

4. **Container CPU Usage**
   - Query: `rate(container_cpu_usage_seconds_total[5m])`
   - Visualization: Graph
   - Shows CPU utilization

5. **Container Memory Usage**
   - Query: `container_memory_usage_bytes`
   - Visualization: Graph
   - Shows memory consumption

6. **Database Connection Status**
   - Query: Custom metric or health check status
   - Visualization: Stat panel
   - Shows MongoDB connection health

**Dashboard JSON:**
A sample Grafana dashboard JSON can be generated from the above queries. The dashboard should include:
- Request metrics (rate, latency, errors)
- Container metrics (CPU, memory)
- Database health
- Alert thresholds

---

## Commands Reference

### Local Development

#### Docker Compose

```bash
# Build and start all services
docker compose up --build

# Start in detached mode
docker compose up -d --build

# View logs
docker compose logs -f app
docker compose logs -f mongodb

# Stop services
docker compose down

# Stop and remove volumes (clean slate)
docker compose down -v

# Rebuild specific service
docker compose build app
docker compose up -d app
```

#### Application

```bash
# Install dependencies
pnpm install

# Run in development mode
pnpm start:dev

# Run tests
pnpm test

# Run linter
pnpm lint

# Build application
pnpm build

# Run production build
pnpm start:prod
```

### Terraform

#### Initial Setup

```bash
cd infra/terraform

# Ensure key.json exists (not in Git)
ls -la key.json

# Initialize Terraform
terraform init

# Validate configuration
terraform validate

# Plan changes
terraform plan

# Apply infrastructure
terraform apply

# Review outputs
terraform output
```

#### Get GKE Credentials

```bash
# Using Terraform output
terraform output -raw get_credentials_command | bash

# Or manually
gcloud container clusters get-credentials tech-challenge-cluster \
  --region europe-west1 \
  --project tech-challenge-bizaway
```

#### Destroy Infrastructure

```bash
# Destroy all resources (use with caution!)
terraform destroy
```

### Kubernetes

#### Apply Manifests

```bash
# Apply all manifests
kubectl apply -f k8s/

# Apply specific resource
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/mongo-secret.yaml
kubectl apply -f k8s/mongo-configmap.yaml
kubectl apply -f k8s/mongo-pvc.yaml
kubectl apply -f k8s/mongo-init-configmap.yaml
kubectl apply -f k8s/mongo-deployment.yaml
kubectl apply -f k8s/mongo-service.yaml
kubectl apply -f k8s/app-configmap.yaml
kubectl apply -f k8s/app-secret.yaml
kubectl apply -f k8s/app-deployment.yaml
kubectl apply -f k8s/app-service.yaml
```

#### Check Status

```bash
# Check pods
kubectl get pods -n challenge

# Check services
kubectl get svc -n challenge

# Check deployments
kubectl get deployments -n challenge

# Describe pod
kubectl describe pod <pod-name> -n challenge

# View logs
kubectl logs -f deployment/tech-challenge-app -n challenge
kubectl logs -f deployment/mongodb -n challenge
```

#### Access Application

```bash
# Get LoadBalancer external IP
kubectl get svc tech-challenge-app -n challenge

# Port forward (alternative)
kubectl port-forward svc/tech-challenge-app 3000:80 -n challenge

# Access MongoDB (port forward)
kubectl port-forward svc/mongodb 27017:27017 -n challenge
```

#### Update Deployment

```bash
# Update image
kubectl set image deployment/tech-challenge-app \
  app=tech-challenge:new-tag \
  -n challenge

# Rollout status
kubectl rollout status deployment/tech-challenge-app -n challenge

# Rollback
kubectl rollout undo deployment/tech-challenge-app -n challenge
```

#### Delete Resources

```bash
# Delete all resources in namespace
kubectl delete -f k8s/

# Delete namespace (deletes all resources)
kubectl delete namespace challenge
```

### Monitoring

#### Access Metrics

```bash
# Port forward to access metrics
kubectl port-forward svc/tech-challenge-app 3000:80 -n challenge

# View metrics
curl http://localhost:3000/metrics

# View health
curl http://localhost:3000/health
```

#### Prometheus (if installed)

```bash
# Access Prometheus UI (if deployed)
kubectl port-forward svc/prometheus 9090:9090 -n monitoring

# Query metrics
# http://localhost:9090/graph
```

---

## Security Considerations

### Container Security

1. **Non-root User:** All containers run as non-root users
2. **Minimal Base Images:** Alpine Linux reduces attack surface
3. **Read-only Filesystem:** Where possible (MongoDB requires write access)
4. **Dropped Capabilities:** Containers drop all unnecessary capabilities
5. **No Privilege Escalation:** `allowPrivilegeEscalation: false`

### Secrets Management

**Current Implementation:**
- Secrets stored in Kubernetes Secrets (base64 encoded)
- `.env` files for local development (gitignored)

**Production Recommendations:**
- Use **GCP Secret Manager** or **HashiCorp Vault**
- Use **Sealed Secrets** or **External Secrets Operator**
- Rotate secrets regularly
- Never commit secrets to Git

### Network Security

1. **VPC:** Isolated network for GKE cluster
2. **Network Policies:** Enabled in GKE cluster
3. **Private Cluster:** Can be enabled for additional security
4. **Service Mesh:** Consider Istio or Linkerd for advanced security

### Image Security

1. **Image Scanning:** Scan Docker images for vulnerabilities
2. **Base Image Updates:** Regularly update base images
3. **Multi-stage Builds:** Reduce attack surface
4. **Image Registry:** Use private registry (GCR/Artifact Registry)

### Access Control

1. **RBAC:** Configure Kubernetes RBAC for service accounts
2. **IAM:** Use GCP IAM for service account permissions
3. **Workload Identity:** Enabled for secure GCP access
4. **Least Privilege:** Grant minimum required permissions

### Compliance

1. **Audit Logging:** Enable GKE audit logs
2. **Monitoring:** Monitor for security events
3. **Backup:** Regular backups of MongoDB data
4. **Disaster Recovery:** Plan for data recovery

---

## Conclusion

This DevOps solution provides a complete, production-ready infrastructure for the NestJS Browser Info Logger application. It includes:

✅ **Containerization** with multi-stage Docker builds
✅ **Local Development** with Docker Compose
✅ **CI/CD** with GitHub Actions
✅ **Infrastructure as Code** with Terraform
✅ **Kubernetes Deployment** with best practices
✅ **Monitoring** with Prometheus metrics
✅ **Security** with non-root users and proper configurations

The solution is designed to be scalable, maintainable, and secure, following industry best practices for cloud-native applications.

---

## Additional Notes

- **Service Account Key:** The `infra/terraform/key.json` file must be kept secure and never committed to Git
- **Environment Variables:** Create `.env` files for local development (already gitignored)
- **Image Registry:** Update Kubernetes manifests to use a proper image registry (GCR/Artifact Registry) in production
- **Secrets:** Implement proper secret management (GCP Secret Manager, Vault, etc.) for production
- **Monitoring:** Deploy Prometheus and Grafana in the cluster for full monitoring capabilities
- **Backup:** Implement regular MongoDB backups for production data

