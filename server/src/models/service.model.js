import mongoose from "mongoose";

const runbookStepSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 120,
  },
  commandHint: {
    type: String,
    trim: true,
    maxlength: 240,
    default: "",
  },
});

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    environment: {
      type: String,
      required: true,
      enum: ["prod", "staging", "dev"],
    },
    status: {
      type: String,
      enum: ["operational", "degraded", "outage"],
      default: "operational",
    },
    repoUrl: {
      type: String,
      trim: true,
      default: "",
      validate: {
        validator: (value) => !value || /^https?:\/\/.+/.test(value),
        message: "repoUrl must be a valid http or https URL",
      },
    },
    dependsOn: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Service" }],
      default: [],
    },
    runbookSteps: {
      type: [runbookStepSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

serviceSchema.index({ name: 1, environment: 1 }, { unique: true });
serviceSchema.index({ dependsOn: 1 });

const Service = mongoose.model("Service", serviceSchema);

export default Service;
