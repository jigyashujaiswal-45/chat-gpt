const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

async function generateResponse(content) {

    const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: content,
        config: {
            temperature: 0.7,
            
        }
    });

    return response.text;
}

// async function generateVector(content){

//     const response = await ai.models.embedContent({
//         model: 'gemini-embedding-2',
//         contents: content ,
//         config: {
//             outputDimensionality: 768
//         }
//     })
//    return response.embeddings[ 0 ].values
// }
async function generateVector(content) {
    const response = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: content,
        config: {
            outputDimensionality: 768
        }
    });

    const vectors = response.embeddings?.[0]?.values;

    console.log("Embedding length:", vectors?.length);
    console.log("Is array:", Array.isArray(vectors));

    return vectors;
}

module.exports = {
    generateResponse,
    generateVector
};