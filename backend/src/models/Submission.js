const mongoose = require("mongoose");

const submissionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    problemId: String,

    code: String,

    verdict: String,

    language: String,

    time: Number,

    memory: Number,

    cfSubmissionId: String,

    errorMessage: String,
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("Submission", submissionSchema);
