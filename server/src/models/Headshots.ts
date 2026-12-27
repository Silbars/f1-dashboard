import { model, Schema } from 'mongoose';

// One row per season: [driver code, photo URL] pairs. Empty when OpenF1 has no finished race for it.
const HeadshotsSchema = new Schema({
  season: { type: Number, required: true, unique: true },
  photos: { type: Schema.Types.Mixed, required: true },
});

export const HeadshotsModel = model('Headshots', HeadshotsSchema);
