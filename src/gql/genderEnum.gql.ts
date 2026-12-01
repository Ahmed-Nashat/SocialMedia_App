import { GraphQLEnumType } from "graphql";
import { enums } from "../common/index.js";

export const graphQlGenderEnum = new GraphQLEnumType({
  name: "graphQlGenderEnum",
  values: {
    male: { value: enums.genderEnum.male },
    female: { value: enums.genderEnum.female },
  },
});
