# Multi-stage build cho Kallo Go Backend
FROM golang:1.23-alpine AS builder
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /kallo-api ./cmd/api && CGO_ENABLED=0 GOOS=linux go build -o /ai-worker ./cmd/ai-worker

FROM alpine:3.21
RUN apk add --no-cache ca-certificates wget
WORKDIR /app
COPY --from=builder /kallo-api /ai-worker /app/
COPY migrations /app/migrations
EXPOSE 8080
ENTRYPOINT ["/app/kallo-api"]
