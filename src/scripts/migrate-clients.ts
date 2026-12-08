import { connectDb, disconnectDb } from "../config/db.js";
import { ClientModel } from "../models/client.model.js";
import { VisitModel } from "../models/visit.model.js";
import { buildSearchText } from "../utils/search.js";

const UK_COLLATION = { locale: "uk", strength: 2 } as const;

async function migrate() {
  await connectDb();
  let linked = 0;
  let created = 0;

  try {
    const visits = await VisitModel.find({ $or: [{ clientId: null }, { clientId: { $exists: false } }] })
      .sort({ createdAt: 1 })
      .lean();

    for (const v of visits) {
      let client = v.eid ? await ClientModel.findOne({ eid: v.eid }) : null;

      if (!client) {
        client = await ClientModel.findOne({
          lastName: v.lastName,
          firstName: v.firstName,
          middleName: v.middleName ?? null,
          birthDate: v.birthDate,
          eid: { $in: [null, v.eid ?? null] },
        }).collation(UK_COLLATION);
      }

      if (!client) {
        const person = {
          lastName: v.lastName,
          firstName: v.firstName,
          middleName: v.middleName ?? null,
          birthDate: v.birthDate,
          eid: v.eid ?? null,
          phone: v.phone ?? null,
        };
        client = await ClientModel.create({ ...person, searchText: buildSearchText(person), createdBy: v.createdBy });
        created += 1;
      } else {
        let changed = false;
        if (!client.eid && v.eid) {
          client.eid = v.eid;
          changed = true;
        }
        if (!client.phone && v.phone) {
          client.phone = v.phone;
          changed = true;
        }
        if (changed) {
          client.searchText = buildSearchText(client);
          await client.save();
        }
      }

      await VisitModel.updateOne({ _id: v._id }, { $set: { clientId: client._id } });
      linked += 1;
    }

    console.log(`Готово: візитів прив'язано — ${linked}, клієнтів створено — ${created}.`);
    console.log("Дані особи у візитах лишились як були. Щоб узгодити їх з клієнтом, достатньо будь-якої правки клієнта в профілі.");
  } finally {
    await disconnectDb();
  }
}

migrate().catch((err) => {
  console.error("Міграція не вдалася:", err);
  process.exitCode = 1;
});
