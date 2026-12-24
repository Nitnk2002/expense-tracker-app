# VM Deployment Guide (Docker + Nginx)

This setup runs **all 4 backend microservices** (`AuthService`, `ExpenseServices`, `dsService`, `userService`), **PostgreSQL**, **MySQL**, **Kafka (KRaft)**, and the **Nginx reverse proxy + APK download website** on a single Linux VM.

All databases, Kafka, and microservice ports remain **private inside the Docker bridge network** — only **Nginx (`:80`)** is exposed publicly.

## 1. Prerequisites on the VM (Ubuntu / Debian)
```bash
sudo apt update && sudo apt install -y docker.io docker-compose-v2 openssl
sudo usermod -aG docker $USER
```
Log out and back in so Docker permissions apply.

## 2. Directory Layout on the VM
Clone all four repositories side-by-side under one folder (matching your local layout):
```text
~/apps/
├── AuthService/
├── ExpenseServices/
├── dsService/
├── userService/
└── ExpenseTrackerApp/
    ├── website/
    └── deploy/
        ├── docker-compose.yml
        ├── nginx.conf
        ├── init-postgres.sql
        └── .env.example
```

## 3. Configure Secrets
```bash
cd ~/apps/ExpenseTrackerApp/deploy
cp .env.example .env
```
Generate a strong Base64 256-bit `JWT_SECRET` and edit `.env`:
```bash
openssl rand -base64 32
nano .env
```
Set `JWT_SECRET`, `DB_PASSWORD`, `MYSQL_PASSWORD`, `MISTRAL_API_KEY`, and `OPENAI_API_KEY`.

## 4. Build and Start All Services
```bash
docker compose up -d --build
```
Check container status and logs:
```bash
docker compose ps
docker compose logs -f --tail=50
```

## 5. Enable HTTPS (Recommended for Production)
Point a domain (e.g., `api.yourdomain.com`) to the VM's public IP, open ports `80` and `443` in your VM firewall (`ufw allow 80,443/tcp`), and run Certbot on the host or place Caddy/Cloudflare in front of Nginx.

## 6. Point the Mobile App to Your VM
Update `API_BASE_URL`, `EXPENSE_API_BASE_URL`, and `DS_API_BASE_URL` in `ExpenseTrackerApp/src/app/api/apiClient.ts` to `https://api.yourdomain.com/auth`, `/expense`, and `/ds`, then rebuild the APK.
