import mongoose from "mongoose";

const checklistItemSchema = new mongoose.Schema({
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
  done: {
    type: Boolean,
    default: false,
  },
  completedAt: {
    type: Date,
    default: null,
  },
});

const timelineEntrySchema = new mongoose.Schema({
  message: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 1000,
  },
  statusChangedTo: {
    type: String,
    enum: ["open", "investigating", "mitigated", "resolved", null],
    default: null,
  },
  authorName: {
    type: String,
    trim: true,
    maxlength: 60,
    default: "Responder",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const incidentSchema = new mongoose.Schema(
  {
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 2000,
    },
    severity: {
      type: String,
      required: true,
      enum: ["P1", "P2", "P3", "P4"],
    },
    status: {
      type: String,
      enum: ["open", "investigating", "mitigated", "resolved"],
      default: "open",
    },
    assignee: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "",
    },
    tags: {
      type: [{ type: String, trim: true, maxlength: 30 }],
      default: [],
      validate: {
        validator: (arr) => arr.length <= 5,
        message: "Maximum of 5 tags allowed",
      },
    },
    rootCause: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: "",
    },
    followUpActions: {
      type: [{ type: String, trim: true, maxlength: 240 }],
      default: [],
      validate: {
        validator: (arr) => arr.length <= 10,
        message: "Maximum of 10 follow-up actions allowed",
      },
    },
    checklist: {
      type: [checklistItemSchema],
      default: [],
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ service: 1, status: 1 });
incidentSchema.index({ title: "text", description: "text" });

const Incident = mongoose.model("Incident", incidentSchema);

export default Incident;
