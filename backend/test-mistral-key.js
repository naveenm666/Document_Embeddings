// Quick test script to verify Mistral API key
require('dotenv').config();
const { createMistral } = require('@ai-sdk/mistral');
const { generateText } = require('ai');

async function testMistralKey() {
  const apiKey = process.env.MISTRAL_API_KEY;
  
  if (!apiKey) {
    console.error('❌ MISTRAL_API_KEY is not set in .env file');
    process.exit(1);
  }
  
  console.log(`✓ API Key found (length: ${apiKey.length})`);
  console.log(`✓ API Key starts with: ${apiKey.substring(0, 10)}...`);
  
  try {
    const provider = createMistral({
      apiKey: apiKey,
    });
    
    console.log('\n🧪 Testing API call...');
    const result = await generateText({
      model: provider('mistral-small-latest'),
      prompt: 'Say "Hello" in one word.',
      maxTokens: 10,
    });
    
    console.log('✅ API Key is valid!');
    console.log(`✅ Response: ${result.text}`);
  } catch (error) {
    if (error.statusCode === 401) {
      console.error('\n❌ API Key is INVALID or EXPIRED');
      console.error('Please:');
      console.error('1. Check your Mistral AI account at https://console.mistral.ai/');
      console.error('2. Generate a new API key');
      console.error('3. Update MISTRAL_API_KEY in your .env file');
      console.error('\nError details:', error.message);
    } else {
      console.error('\n❌ Error:', error.message);
    }
    process.exit(1);
  }
}

testMistralKey();

