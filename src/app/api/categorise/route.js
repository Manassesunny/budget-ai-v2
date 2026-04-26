export async function POST(request) {
  try {
    const { descriptions } = await request.json();

    if (!descriptions || !Array.isArray(descriptions)) {
      return Response.json({ error: "Invalid input" }, { status: 400 });
    }

    const formatted = descriptions.map((d, i) => `${i}: ${d}`).join("\n");

    const prompt = `You are a UK bank transaction categoriser. Given these transactions (index: description), return ONLY a JSON array of objects with "index" and "category" fields.

Categories to use: Groceries, Transport, Dining, Rent, Subscriptions, Shopping, Healthcare, Entertainment, Utilities, Income, Other

Transactions:
${formatted}

Return ONLY valid JSON array like: [{"index":0,"category":"Groceries"},...]`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1 },
        }),
      }
    );

    const data = await response.json();
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
    const clean = raw.replace(/```json|```/g, "").trim();
    const categories = JSON.parse(clean);

    return Response.json({ categories });
  } catch (error) {
    console.error("Categorise error:", error);
    return Response.json(
      { error: "Categorisation failed: " + error.message },
      { status: 500 }
    );
  }
}
