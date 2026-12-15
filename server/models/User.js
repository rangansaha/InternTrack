import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254, unique: true },
  passwordHash: { type: String, required: true, select: false }
}, {
  timestamps: true,
  versionKey: false,
  bufferCommands: false,
  toJSON: {
    transform: (_doc, ret) => {
      delete ret.passwordHash;
      return ret;
    }
  }
});

export default mongoose.model('User', userSchema);
