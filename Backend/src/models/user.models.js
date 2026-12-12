import mongoose from "mongoose"
import jwt from "jsonwebtoken"
import { PASSWORD_MIN_LENGTH, PASSWORD_ERROR_MESSAGE } from "../utils/validation.js"
import { hashPassword, verifyPassword } from "../utils/password.js"

const userschema = new mongoose.Schema({
    fullName: {
        type: String,
        trim: true
    },

    username: {
        type: String,
        required: true,
        unique: true
    },

    email: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true
    },

    password: {
        type: String,
        required: true,
        minlength: [PASSWORD_MIN_LENGTH, PASSWORD_ERROR_MESSAGE]
    },

    avatar: {
        type: String,
        trim: true
    },

    avatarPublicId: {
        type: String,
        trim: true
    },

    
    RefreshToken:{
        type:String
    },

    // Password-reset state is never returned by normal user queries. Only the
    // reset flow explicitly selects these fields. The raw token is never
    // stored; resetPasswordTokenHash holds its SHA-256 digest.
    resetPasswordTokenHash: {
        type: String,
        select: false,
        index: true
    },

    resetPasswordExpires: {
        type: Date,
        select: false
    },

    // Used to reject access/refresh tokens issued before a password reset,
    // without invalidating sessions for users who never reset their password.
    passwordChangedAt: {
        type: Date,
        select: false
    }

}, { timestamps: true })

userschema.pre("save",async function(){
    if(!this.isModified("password")) return ;
    this.password=await hashPassword(this.password)
})

userschema.methods.checkpassword=async function(password){
    return await verifyPassword(password,this.password)
}

userschema.methods.generateAccessToken = function() {
    return jwt.sign(
        {
            _id: this._id,
            email: this.email,
            username: this.username
        },
        process.env.ACCESS_TOKEN_SECRET,
        {
            expiresIn: process.env.ACCESS_TOKEN_EXPIRY
        }
    )
}
userschema.methods.generateRefreshToken= function(){
     return jwt.sign({
        _id:this._id
    },
    process.env.REFRESH_TOKEN_SECRET,
    {
        expiresIn:process.env.REFRESH_TOKEN_EXPIRY
    }
)
}

export const user = mongoose.model("user", userschema)