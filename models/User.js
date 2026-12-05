
const mongoose = require("mongoose");

// Saved Notes Schema
const savedNoteSchema = new mongoose.Schema({
    id: {
        type: String,
        default: ""
    },
    title: {
        type: String,
        required: true,
        trim: true
    },
    content: {
        type: String,
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Student Profile Schema
const profileSchema = new mongoose.Schema({
    name: {
        type: String,
        default: ""
    },
    college: {
        type: String,
        default: ""
    },
    course: {
        type: String,
        default: ""
    },
    year: {
        type: String,
        default: ""
    }
}, { _id: false });

// Main User Schema
const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        password: {
            type: String,
            required: true,
            select: false
        },
        profile: {
            type: profileSchema,
            default: () => ({})
        },
        savedNotes: {
            type: [savedNoteSchema],
            default: []
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("User", userSchema);
