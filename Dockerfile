FROM node:24-alpine AS web
WORKDIR /app
COPY apps/web/package*.json ./
RUN npm ci
COPY apps/web/ ./
RUN npm run build
FROM golang:1.27-alpine AS build
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
COPY --from=web /app/dist ./apps/web/dist
RUN CGO_ENABLED=0 go build -trimpath -o /vision ./cmd/vision-server
FROM scratch
COPY --from=build /vision /vision
USER 65532:65532
ENTRYPOINT ["/vision"]
