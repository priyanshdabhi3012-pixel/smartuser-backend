// backend/config/db.js
import mongoose from "mongoose";

const connectDB = async () => {
  try {
    // Name of the env var you expect (change if your code uses a different name)
    const mongoUri = process.env.MONGO_URI || process.env.DATABASE_URL || process.env.MONGO_URL;

    console.log("DEBUG: process.env.MONGO_URI =", mongoUri ? "[present]" : "[undefined]");

    if (!mongoUri || typeof mongoUri !== "string") {
      throw new Error(
        "Missing MONGO_URI environment variable. Please set MONGO_URI in your .env (or ensure dotenv.config() runs before connectDB)."
      );
    }

    const conn = await mongoose.connect(mongoUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      // useCreateIndex and useFindAndModify are removed in newer mongoose versions
    });

    console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (err) {
    console.error("Error connecting to MongoDB:", err.message || err);
    // Exit the process — server shouldn't run without DB if you rely on it
    process.exit(1);
  }
};

export default connectDB;
