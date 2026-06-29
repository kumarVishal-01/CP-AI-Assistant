const mongoose = require("mongoose");

const problemSchema = new mongoose.Schema(
  {
    problemId: String,

    title: String,

    rating: Number,

    tags: [String],

    statement: String,

    inputSpecification: String,

    outputSpecification: String,

    sampleTests: [
      {
        input: String,
        output: String,
      },
    ],

    url: String,
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("Problem", problemSchema);
