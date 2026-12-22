FROM python:3.13-alpine
RUN apk add --no-cache tzdata
WORKDIR /app
COPY server.py ./
COPY gallery/ gallery/
RUN ln -s /config .local
CMD ["python3", "-B", "server.py", "--bind", "0.0.0.0"]
