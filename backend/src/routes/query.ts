import express from 'express';
import { processQuery } from '../controllers/queryProcessor';

const router = express.Router();

/**
 * Route to handle query requests - returns JSON response
 * POST /api/query
 * Body: { query: string }
 */
router.post('/query', async (req, res) => {
  try {
    const { query } = req.body;

    if (!query) {
      return res.status(400).json({ 
        success: false,
        message: 'Query is required',
        response: null,
        sources: []
      });
    }

    // processQuery handles all logic and sends JSON response
    await processQuery(query, res);

  } catch (error: any) {
    console.error('Error processing query:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Internal server error',
      response: null,
      sources: []
    });
  }
});

export default router;

