const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
const port = process.env.PORT || 4000;

// Middleware
app.use(cors()); 
app.use(express.json());

// --- Weather API ---
app.get('/weather', async (req, res) => {
  try {
    const city = req.query.city;
    if (!city) return res.status(400).json({ error: 'Missing city parameter' });

    // Geocode the city
    const geo = await axios.get(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`
    );

    if (!geo.data.results || geo.data.results.length === 0) {
      return res.status(404).json({ error: 'City not found' });
    }

    const g = geo.data.results[0];

    // Fetch current weather
    const w = await axios.get(
      `https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&current_weather=true`
    );

    res.json({
      location: `${g.name}, ${g.country}`,
      temperature: w.data.current_weather.temperature,
      windspeed: w.data.current_weather.windspeed,
      time: w.data.current_weather.time,
    });
  } catch (e) {
    console.error('Weather error:', e.message);
    res.status(500).json({ error: 'Failed to fetch weather data' });
  }
});

// --- Currency Converter API ---
app.get('/convert', async (req, res) => {
  try {
    const { from = 'INR', to = 'USD', amount = '1' } = req.query;
    const a = parseFloat(amount);
    if (isNaN(a) || a <= 0) {
      return res.status(400).json({ error: 'Invalid amount' });
    }

    // Try main API
    let rate = null;
    try {
      const r = await axios.get(`https://open.er-api.com/v6/latest/${from.toUpperCase()}`);
      rate = r.data?.rates?.[to.toUpperCase()];
    } catch (apiErr) {
      console.log('Primary API failed:', apiErr.message);
    }

    // Fallback to exchangerate.host if first one fails
    if (!rate) {
      try {
        const r2 = await axios.get(`https://api.exchangerate.host/latest?base=${from.toUpperCase()}`);
        rate = r2.data?.rates?.[to.toUpperCase()];
      } catch (apiErr2) {
        console.log('Fallback API failed:', apiErr2.message);
      }
    }

    // Final fallback: mock rate if both fail
    if (!rate) {
      console.log('⚠️ Using mock rate since both APIs failed');
      const mockRates = { USD: 0.012, EUR: 0.011, INR: 1 };
      rate = mockRates[to.toUpperCase()] || 1;
    }

    const result = parseFloat((a * rate).toFixed(2));

    res.json({
      from: from.toUpperCase(),
      to: to.toUpperCase(),
      amount: a,
      rate,
      result,
      source: rate ? 'live/fallback' : 'mock',
    });
  } catch (e) {
    console.error('Convert error:', e.message);
    res.status(500).json({ error: 'Unexpected server error' });
  }
});


// --- Motivational Quote API ---
app.get('/quote', async (req, res) => {
  try {
    const q = await axios.get('https://type.fit/api/quotes');
    if (!Array.isArray(q.data)) throw new Error('Invalid quote data');
    const pick = q.data[Math.floor(Math.random() * q.data.length)];
    res.json({ text: pick.text, author: pick.author || 'Unknown' });
  } catch (e) {
    console.error('Quote error:', e.message);
    // Fallback quote
    res.json({
      text: 'Keep going! You are doing great.',
      author: 'Unknown',
    });
  }
});


// --- Root route ---
app.get('/', (req, res) => {
  res.send({ message: 'Backend running successfully 🚀' });
});

app.listen(port, () => console.log(`✅ Backend running on port ${port}`));
