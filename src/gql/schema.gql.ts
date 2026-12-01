import { GraphQLSchema } from "graphql";
import { query, mutation } from "./index.js";

export const schema = new GraphQLSchema({
  query,
  mutation,
});
