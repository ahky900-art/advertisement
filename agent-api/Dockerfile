FROM python:3.12-slim
WORKDIR /app
COPY agent-api/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt
COPY agent-api/ /app/agent-api/
EXPOSE 8001
CMD ["uvicorn", "main:app", "--app-dir", "agent-api", "--host", "0.0.0.0", "--port", "8001"]
