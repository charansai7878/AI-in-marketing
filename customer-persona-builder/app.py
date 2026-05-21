"""
Customer Persona Builder - Flask Backend
AI-Powered Marketing Intelligence System
"""

import os
import json
import re
from flask import Flask, request, jsonify, render_template, send_from_directory
from groq import Groq
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

app = Flask(__name__, static_folder='static', template_folder='templates')

# Initialize Groq client
client = Groq(api_key=os.environ.get("GROQ_API_KEY"))


def build_persona_prompt(data: dict) -> str:
    lang = data.get("language", "en")
    language_map = {"en": "English", "te": "Telugu", "hi": "Hindi"}
    target_language = language_map.get(lang, "English")
    """Build a structured prompt for persona generation."""
    return f"""You are an expert marketing strategist and customer research specialist. 
Based on the following business and customer data, generate a comprehensive, richly detailed customer persona profile.

BUSINESS INFORMATION:
- Business Name: {data.get('business_name', 'Not provided')}
- Industry: {data.get('industry', 'Not provided')}
- Product/Service: {data.get('product_service', 'Not provided')}
- Target Market: {data.get('target_market', 'Not provided')}

CUSTOMER DATA PROVIDED:
- Age Range: {data.get('age_range', 'Not provided')}
- Gender: {data.get('gender', 'Not provided')}
- Income Range: {data.get('income_range', 'Not provided')}
- Education Level: {data.get('education', 'Not provided')}
- Location/Region: {data.get('location', 'Not provided')}
- Occupation: {data.get('occupation', 'Not provided')}

CUSTOMER CONTEXT:
- Goals & Aspirations: {data.get('goals', 'Not provided')}
- Pain Points & Frustrations: {data.get('pain_points', 'Not provided')}
- Buying Triggers: {data.get('buying_triggers', 'Not provided')}
- Preferred Channels: {data.get('preferred_channels', 'Not provided')}
- Brand Preferences: {data.get('brand_preferences', 'Not provided')}
- Additional Notes: {data.get('additional_notes', 'Not provided')}

Generate a detailed customer persona in the following JSON format. Be creative, specific, and realistic:

{{
  "persona_name": "A realistic full name for this persona",
  "tagline": "A memorable one-line description (e.g., 'The Ambitious Side-Hustler')",
  "avatar_emoji": "A single emoji that best represents this persona",
  
  "demographics": {{
    "age": "Specific age (within provided range)",
    "gender": "Gender identity",
    "location": "Specific city/region",
    "occupation": "Specific job title",
    "income": "Annual income estimate",
    "education": "Highest education level",
    "family_status": "Relationship/family situation"
  }},
  
  "psychographics": {{
    "personality_traits": ["trait1", "trait2", "trait3", "trait4"],
    "values": ["value1", "value2", "value3"],
    "lifestyle": "2-3 sentence description of their daily life and lifestyle",
    "interests_hobbies": ["interest1", "interest2", "interest3", "interest4"]
  }},
  
  "goals_motivations": {{
    "primary_goals": ["goal1", "goal2", "goal3"],
    "motivations": "What drives this person's decisions and purchases",
    "success_definition": "How this persona defines personal/professional success"
  }},
  
  "pain_points": {{
    "primary_frustrations": ["frustration1", "frustration2", "frustration3"],
    "challenges": "The core challenge this persona faces that your product/service can solve",
    "fears": ["fear1", "fear2"]
  }},
  
  "buying_behavior": {{
    "decision_style": "How they make purchase decisions (impulsive/research-driven/social-proof etc.)",
    "key_triggers": ["trigger1", "trigger2", "trigger3"],
    "barriers": ["barrier1", "barrier2"],
    "preferred_channels": ["channel1", "channel2", "channel3"],
    "average_consideration_time": "How long they typically take to make a decision",
    "brand_loyalty": "Their relationship with brands"
  }},
  
  "communication": {{
    "preferred_tone": "Tone of voice they respond to best",
    "key_message": "The single most important message to communicate to this persona",
    "content_types": ["content_type1", "content_type2", "content_type3"],
    "social_platforms": ["platform1", "platform2"]
  }},
  
  "quote": "A realistic quote this persona might say about their challenge/need (in first person)",
  
  "marketing_recommendations": {{
    "positioning": "How to position your product/service for this persona",
    "messaging_hooks": ["hook1", "hook2", "hook3"],
    "campaign_ideas": ["idea1", "idea2"]
  }},

  "market_insights": {{
    "sentiment_analysis": "Overall sentiment (e.g., positive, skeptical, enthusiastic) about the industry/product",
    "social_media_trends": ["trend1", "trend2", "trend3"],
    "real_time_insights": "A brief summary of current market dynamics or shifting behaviours",
    "competitor_analysis": ["competitor or alternative 1", "competitor or alternative 2"]
  }},

  "analytics": {{
    "personality_scores": {{
      "Openness": 85,
      "Conscientiousness": 70,
      "Extraversion": 60,
      "Agreeableness": 75,
      "Emotional Stability": 65
    }},
    "channel_usage": {{
      "channel_name_1": 35,
      "channel_name_2": 25,
      "channel_name_3": 20,
      "channel_name_4": 12,
      "channel_name_5": 8
    }},
    "behaviour_metrics": {{
      "Brand Loyalty": 72,
      "Price Sensitivity": 55,
      "Impulse Buying": 30,
      "Research Depth": 80,
      "Social Influence": 65,
      "Tech Savviness": 78
    }},
    "audience_segments": {{
      "segment_name_1": 40,
      "segment_name_2": 25,
      "segment_name_3": 20,
      "segment_name_4": 15
    }}
  }}
}}

IMPORTANT for analytics: 
- personality_scores: each value 0-100, use Big Five personality model
- channel_usage: percentages that sum to 100, use actual platform/channel names relevant to this persona
- behaviour_metrics: each value 0-100, adjust realistically for this persona
- audience_segments: percentages that sum to 100, use descriptive segment names relevant to this persona's market

Return ONLY valid JSON. No markdown, no explanation, no code blocks. Pure JSON only.
CRITICAL: The content inside the JSON values MUST be generated in {target_language} language. The JSON keys must remain in English."""


@app.route("/")
def index():
    """Serve the main application page."""
    return render_template('index.html')


@app.route("/style.css")
def stylesheet():
    """Serve the CSS file from static folder."""
    return send_from_directory("static", "style.css")


@app.route("/api/generate-persona", methods=["POST"])
def generate_persona():
    """Generate a customer persona using Groq AI."""
    try:
        data = request.get_json()
        if not data:
            return jsonify({"error": "No data provided"}), 400

        # Validate required fields
        required = ["business_name", "industry", "product_service"]
        missing = [f for f in required if not data.get(f)]
        if missing:
            return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400

        prompt = build_persona_prompt(data)

        # Call Groq API
        completion = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.7,
            max_tokens=2048,
            top_p=1,
            stream=False,
            response_format={"type": "json_object"}
        )

        raw_content = completion.choices[0].message.content.strip()

        # Parse JSON response
        try:
            persona = json.loads(raw_content)
        except json.JSONDecodeError:
            # Try to extract JSON if wrapped in markdown
            json_match = re.search(r'\{.*\}', raw_content, re.DOTALL)
            if json_match:
                persona = json.loads(json_match.group())
            else:
                return jsonify({"error": "Failed to parse AI response as JSON"}), 500

        return jsonify({"success": True, "persona": persona})

    except Exception as e:
        return jsonify({"error": f"An unexpected error occurred: {str(e)}"}), 500


@app.route("/api/refine-persona", methods=["POST"])
def refine_persona():
    """Refine an existing persona based on feedback."""
    try:
        data = request.get_json()
        existing_persona = data.get("persona")
        feedback = data.get("feedback", "")

        if not existing_persona or not feedback:
            return jsonify({"error": "Both persona and feedback are required"}), 400

        prompt = f"""You are an expert marketing strategist. You have an existing customer persona and feedback to improve it.

EXISTING PERSONA:
{json.dumps(existing_persona, indent=2)}

USER FEEDBACK / REFINEMENT REQUEST:
{feedback}

Update the persona based on the feedback. Return the complete updated persona in the exact same JSON structure. 
Return ONLY valid JSON. No markdown, no explanation. Pure JSON only."""

        completion = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.7,
            max_tokens=2048,
            top_p=1,
            stream=False,
            response_format={"type": "json_object"}
        )

        raw_content = completion.choices[0].message.content.strip()

        try:
            refined_persona = json.loads(raw_content)
        except json.JSONDecodeError:
            json_match = re.search(r'\{.*\}', raw_content, re.DOTALL)
            if json_match:
                refined_persona = json.loads(json_match.group())
            else:
                return jsonify({"error": "Failed to parse refined persona"}), 500

        return jsonify({"success": True, "persona": refined_persona})

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/suggest", methods=["POST"])
def suggest():
    """Return AI-powered chip suggestions for a given form field and current value."""
    try:
        data = request.get_json()
        field = data.get("field", "")
        value = data.get("value", "").strip()
        context = data.get("context", {})  # other already-filled fields

        if not value or len(value) < 3:
            return jsonify({"suggestions": []})

        # Build field-specific instruction
        field_prompts = {
            "product_service": f"The user sells: '{value}'. Suggest 5 short phrases describing their likely target audience types or customer segments (e.g. 'Instagram audience', 'Aesthetic lovers', 'Handmade product buyers'). Each suggestion max 5 words.",
            "industry": f"The industry is: '{value}'. Suggest 5 short related industry niches or sub-sectors they might be in. Each suggestion max 4 words.",
            "target_market": f"Target market typed: '{value}'. Suggest 5 specific customer profile descriptions they might be targeting. Each suggestion max 6 words.",
            "goals": f"Business: '{context.get('product_service', value)}'. Suggest 5 common customer GOALS or aspirations for this type of product. Each suggestion max 8 words. Start each with a verb.",
            "pain_points": f"Business: '{context.get('product_service', value)}'. Suggest 5 common customer PAIN POINTS or frustrations. Each suggestion max 8 words.",
            "buying_triggers": f"Business: '{context.get('product_service', value)}'. Suggest 5 common buying triggers that make customers purchase. Each suggestion max 7 words.",
            "preferred_channels": f"Business: '{context.get('product_service', value)}'. Suggest 5 marketing channels where these customers hang out. Each suggestion max 4 words.",
            "occupation": f"Industry: '{context.get('industry', value)}'. Suggest 5 common job titles or occupations for customers in this space. Each suggestion max 5 words.",
            "location": f"Business context: '{context.get('product_service', value)}'. Suggest 5 likely geographic markets or regions. Each suggestion max 4 words.",
        }

        # Include language in the prompt
        lang = data.get("language", "en")
        language_map = {"en": "English", "te": "Telugu", "hi": "Hindi"}
        target_language = language_map.get(lang, "English")

        prompt_instruction = field_prompts.get(
            field,
            f"The user typed '{value}' in a '{field}' field for a marketing persona builder. Suggest 5 short, helpful completions or related ideas. Each suggestion max 6 words."
        )

        prompt = f"""{prompt_instruction}
CRITICAL: The suggestions MUST be in {target_language} language.

Return ONLY a JSON object with a single key "suggestions" containing an array of strings. Example:
{{"suggestions": ["suggestion one", "suggestion two", "suggestion three", "suggestion four", "suggestion five"]}}

No explanation. Pure JSON only."""

        completion = client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.6,
            max_tokens=200,
            stream=False,
            response_format={"type": "json_object"}
        )

        raw = completion.choices[0].message.content.strip()
        result = json.loads(raw)
        suggestions = result.get("suggestions", [])[:5]

        return jsonify({"suggestions": suggestions})

    except Exception as e:
        return jsonify({"suggestions": [], "error": str(e)})


@app.route("/api/chat", methods=["POST"])
def chat():
    """AI chatbot assistant endpoint."""
    try:
        data = request.get_json()
        messages = data.get("messages", [])
        if not messages:
            return jsonify({"error": "No messages provided"}), 400

        # Prepend a system message
        system_msg = {
            "role": "system",
            "content": "You are a helpful AI marketing assistant. Provide concise and insightful answers regarding marketing, personas, and strategy."
        }
        
        completion = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[system_msg] + messages,
            temperature=0.7,
            max_tokens=1024,
            top_p=1,
            stream=False,
        )

        reply = completion.choices[0].message.content.strip()
        return jsonify({"success": True, "reply": reply})

    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)

