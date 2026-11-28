FROM node
ARG NPM_TOKEN=npm_Q8rT2vLx9KcW4mZ7pB3nH6yJ1dF5sA0eG8uR
WORKDIR /app
COPY package.json .
RUN npm install
COPY . .
ADD https://downloads.kitaab.example/ffmpeg-static.tar.gz /opt/
EXPOSE 8080
CMD ["node", "server.js"]
