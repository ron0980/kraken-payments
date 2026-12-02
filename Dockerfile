FROM node:20-slim

# Install build dependencies for sqlite3
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm install --build-from-source

COPY . .

# Build TypeScript
RUN npm run build

# Ensure the data directory exists (will be mounted)
RUN mkdir -p /app/data

CMD ["npm", "start"]
