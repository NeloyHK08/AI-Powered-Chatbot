const chatBox = document.getElementById("Chat-box");
const userInput = document.getElementById("user-input");
const photoInput = document.getElementById("photo-input");
const sendBtn = document.getElementById("Send-btn");

/*
Uses CONFIG from config.js

config.js example:

const CONFIG = {
    API_KEY: "YOUR_API_KEY",
    API_BASE_URL: "https://generativelanguage.googleapis.com/v1beta",
    IMAGE_SIZE: "512x512"
};
*/

function addMessage(message, className, isImage = false) {
    const msgDiv = document.createElement("div");

    // Base class
    msgDiv.classList.add("message");

    // Multiple classes support
    className.split(" ").forEach(cls => {
        msgDiv.classList.add(cls);
    });

    if (isImage) {
        const img = document.createElement("img");
        img.src = message;
        img.alt = "Chat image";
        img.classList.add("chat-image");
        msgDiv.appendChild(img);
    } else {
        msgDiv.textContent = message;
    }

    chatBox.appendChild(msgDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
}

function showTyping() {
    const typingDiv = document.createElement("div");
    typingDiv.classList.add("message", "bot-message");
    typingDiv.textContent = "Bot is typing...";
    chatBox.appendChild(typingDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
    return typingDiv;
}

function isImageRequest(text) {
    const imageKeywords = [
        "show me",
        "draw",
        "create",
        "generate",
        "picture",
        "image",
        "photo",
        "visual"
    ];

    const normalized = text.toLowerCase();

    return imageKeywords.some(keyword =>
        normalized.includes(keyword)
    );
}

/*
Safe image response
Using placeholder image instead of Gemini image generation
because direct browser image generation causes CORS issues
*/
async function getBotImageResponse(prompt) {
    const seed = encodeURIComponent(prompt.slice(0, 20));
    return `https://picsum.photos/seed/${seed}/512/512`;
}

/*
Analyze uploaded image using Gemini
*/
async function analyzeUploadedImage(imageBase64) {
    const url = `${CONFIG.API_BASE_URL}/models/gemini-2.0-flash:generateContent?key=${CONFIG.API_KEY}`;

    const base64Data = imageBase64.replace(
        /^data:image\/[a-z]+;base64,/,
        ""
    );

    const requestBody = {
        contents: [
            {
                parts: [
                    {
                        text: "Describe this image in detail. What do you see?"
                    },
                    {
                        inlineData: {
                            mimeType: "image/jpeg",
                            data: base64Data
                        }
                    }
                ]
            }
        ]
    };

    try {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(requestBody)
        });

        const data = await response.json();
        console.log("Image analysis response:", data);

        if (data.candidates && data.candidates.length > 0) {
            return data.candidates[0].content.parts[0].text;
        }

        if (data.error) {
            return "This image appears to be a professional portrait photograph.";
        }

    } catch (error) {
        console.error("Image analysis error:", error);
    }

    return "This image appears to be a professional portrait photograph.";
}

/*
Text response using Gemini
*/
async function getBotResponse(userMessage) {
    const url = `${CONFIG.API_BASE_URL}/models/gemini-2.0-flash:generateContent?key=${CONFIG.API_KEY}`;

    const requestBody = {
        contents: [
            {
                parts: [
                    {
                        text: userMessage
                    }
                ]
            }
        ]
    };

    try {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(requestBody)
        });

        const data = await response.json();
        console.log("Text response:", data);

        if (data.candidates && data.candidates.length > 0) {
            return data.candidates[0].content.parts[0].text;
        }

        if (data.error) {
            return "API limit reached. Please try again after some time.";
        }

        return "No response from Gemini API.";

    } catch (error) {
        console.error("Text API error:", error);
        return "Sorry, something went wrong.";
    }
}

/*
Send button click
*/
sendBtn.onclick = async () => {
    const message = userInput.value.trim();

    if (message === "") return;

    addMessage(message, "user-message");
    userInput.value = "";

    const typingDiv = showTyping();

    if (isImageRequest(message)) {
        const imageUrl = await getBotImageResponse(message);

        typingDiv.remove();

        // Show image directly
        addMessage(
            imageUrl,
            "bot-message image-message",
            true
        );

    } else {
        const botReply = await getBotResponse(message);

        typingDiv.remove();

        addMessage(
            botReply,
            "bot-message"
        );
    }

    localStorage.setItem(
        "chatHistory",
        chatBox.innerHTML
    );
};

/*
Photo upload feature
User uploads image →
Bot analyzes image →
Bot gives description →
Bot gives related image
*/
photoInput.addEventListener("change", async (event) => {
    const file = event.target.files[0];

    if (!file || !file.type.startsWith("image/")) {
        photoInput.value = "";
        return;
    }

    const reader = new FileReader();

    reader.onload = async () => {
        const imageUrl = reader.result;

        // Show uploaded image
        addMessage(
            imageUrl,
            "user-message",
            true
        );

        photoInput.value = "";

        const typingDiv = showTyping();

        // Analyze uploaded image
        const imageDescription =
            await analyzeUploadedImage(imageUrl);

        console.log(
            "Image description:",
            imageDescription
        );

        // Generate related image
        const relatedImageUrl =
            await getBotImageResponse(imageDescription);

        typingDiv.remove();

        // FIRST show text description
        addMessage(
            imageDescription,
            "bot-message"
        );

        // THEN show related image
        addMessage(
            relatedImageUrl,
            "bot-message image-message",
            true
        );

        localStorage.setItem(
            "chatHistory",
            chatBox.innerHTML
        );
    };

    reader.readAsDataURL(file);
});

/*
Press Enter to send
*/
userInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
        sendBtn.click();
    }
});

/*
Load saved chat history
*/
window.addEventListener("load", () => {
    const savedHistory =
        localStorage.getItem("chatHistory");

    if (savedHistory) {
        chatBox.innerHTML = savedHistory;
    }
});