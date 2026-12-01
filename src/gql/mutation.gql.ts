import { GraphQLObjectType, GraphQLString } from "graphql";

export const mutation = new GraphQLObjectType({
  name: "rootMutation",
  fields: {
    sayHi: {
      type: new GraphQLObjectType({
        name: "sayHi_response",
        fields: {
          message: { type: GraphQLString },
        },
      }),
      resolve: () => {
        return {
          message: "mutation",
        };
      },
    },
  },
});