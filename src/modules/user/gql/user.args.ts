import { GraphQLID, GraphQLNonNull } from "graphql";

export const getUserByIdArgs = {
  id: {
    type: new GraphQLNonNull(GraphQLID),
  },
};
