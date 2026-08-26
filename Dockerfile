FROM node:20-slim

# Prisma needs OpenSSL on Debian-slim images to detect libssl correctly.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

EXPOSE 3000

CMD ["npm", "run", "dev"]
