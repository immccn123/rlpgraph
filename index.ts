import Koa from "koa";
import dotenv from "dotenv";

import { postgraphile } from "postgraphile";
import { grafserv } from "grafserv/koa/v2";
import { makePgService } from "@dataplan/pg/adaptors/pg";
import { PostGraphileAmberPreset } from "postgraphile/presets/amber";
import { PostGraphileConnectionFilterPreset } from "postgraphile-plugin-connection-filter";

dotenv.config();

const PORT = Number(process.env.RO_PORT) || 5019;
const DATABASE_URL = process.env.RO_DATABASE_URL;
const API_KEY = process.env.RO_API_KEY;

if (!DATABASE_URL || !API_KEY) {
    console.error("启动失败：环境变量 DATABASE_URL 或 API_KEY 缺失");
    process.exit(1);
}

const app = new Koa();

app.use(async (ctx, next) => {
    const authHeader = ctx.get("authorization");

    if (authHeader !== `Bearer ${API_KEY}`) {
        ctx.status = 401;
        ctx.body = { error: "Unauthorized: Invalid API Key" };
        return;
    }

    await next();
});

const preset = {
    extends: [PostGraphileAmberPreset, PostGraphileConnectionFilterPreset],
    schema: {
        defaultBehavior: "-insert -update -delete",
    },
    pgServices: [
        makePgService({
            connectionString: DATABASE_URL,
            schemas: ["public"],
        }),
    ],
    grafserv: {
        graphqlPath: "/graphql",
        graphiql: true,
    }
};

const pgl = postgraphile(preset);
const serv = pgl.createServ(grafserv);

serv.addTo(app, null).catch((e) => {
    console.error("引擎挂载失败:", e);
    process.exit(1);
});

app.listen(PORT, () => {
    console.log(`API 保护中继已启动端口: ${PORT}`);
    console.log(`必须携带 Header: Authorization: Bearer ${API_KEY}`);
    console.log(`GraphQL 端点: POST http://localhost:${PORT}/graphql`);
});