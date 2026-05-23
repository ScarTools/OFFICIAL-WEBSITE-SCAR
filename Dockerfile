FROM node:18-alpine

WORKDIR /app

# Install server dependencies
COPY server/package*.json ./server/
WORKDIR /app/server
RUN npm install --production

# Copy project files
WORKDIR /app
COPY . .

ENV PORT=3000
EXPOSE 3000

CMD ["node", "server/index.js"]
