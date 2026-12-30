
require("dotenv").config();

const { Pinecone } = require("@pinecone-database/pinecone");

const pc = new Pinecone({
    apiKey: process.env.PINECONE_API_KEY
});

async function createIndex() {
    await pc.createIndex({
        name: "cohort-chat-gpt-legacy",
        dimension: 768,
        metric: "cosine",
        spec: {
            serverless: {
                cloud: "aws",
                region: "us-east-1"
            }
        }
    });

    console.log("Vector index created successfully!");
}

createIndex().catch(console.error);
