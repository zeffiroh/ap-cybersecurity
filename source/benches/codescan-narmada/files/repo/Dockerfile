FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app/ app/
RUN useradd --create-home tempwatch
USER tempwatch
EXPOSE 8080
CMD ["python", "-m", "app.main"]
