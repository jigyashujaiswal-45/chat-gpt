const { Pinecone } = require('@pinecone-database/pinecone');

const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY}); // reads PINECONE_API_KEY

const cohortChatGptIndex = pc.Index('cohort-chat-gpt-legacy');

//vector ko store karke dega
async function createMemory({ vectors, metadata, messageId }) {

    // if (!Array.isArray(vectors) || vectors.length === 0) {
    //     throw new Error("Embedding vectors are empty or invalid");
    // }

    await cohortChatGptIndex.upsert({
        records: [{
            id: messageId,
            values: vectors,
            metadata
        }]
    });
}



async function queryMemory({queryVector, limit =5,metadata}){

const data = await cohortChatGptIndex.query({
    vector: queryVector,
    topK: limit, //as pass bhot sare points ho , closest point jo honge
    filter: metadata? metadata: undefined,
    includeMetadata: true
})

return data.matches

}

module.exports = {createMemory,queryMemory}