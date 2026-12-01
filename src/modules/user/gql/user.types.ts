import {
  GraphQLBoolean,
  GraphQLEnumType,
  GraphQLID,
  GraphQLList,
  GraphQLNonNull,
  GraphQLObjectType,
  GraphQLString,
} from "graphql";
import { enums } from "../../../common/index.js";

const GQLGenderEnum = new GraphQLEnumType({
  name: "GQLGenderEnum",
  values: {
    male: { value: enums.genderEnum.male },
    female: { value: enums.genderEnum.female },
  },
});
const GQLStatusEnum = new GraphQLEnumType({
  name: "GQLStatusEnum",
  values: {
    approved: { value: enums.statusEnum.approved },
    blocked: { value: enums.statusEnum.blocked },
    pending: { value: enums.statusEnum.pending },
    rejected: { value: enums.statusEnum.rejected },
  },
});
const GQLAccountPrivacyEnum = new GraphQLEnumType({
  name: "GQLAccountPrivacyEnum",
  values: {
    private: { value: enums.accountPrivacyEnum.private },
    public: { value: enums.accountPrivacyEnum.public },
  },
});

export const oneUserType = new GraphQLObjectType({
  name: "oneUserType",
  fields: {
    credintialsChangedAt: { type: GraphQLBoolean },
    twoFactorEnabled: { type: GraphQLBoolean },
    phoneNumber: { type: GraphQLString },
    gender: { type: GQLGenderEnum },
    paranoid: { type: GraphQLBoolean },
    firstName: { type: new GraphQLNonNull(GraphQLString) },
    userName: { type: GraphQLString },
    lastName: { type: new GraphQLNonNull(GraphQLString) },
    deletedAt: { type: GraphQLString },
    banned: { type: GraphQLBoolean },
    image: { type: GraphQLString },
    covers: { type: new GraphQLList(GraphQLString) },
    email: { type: new GraphQLNonNull(GraphQLString) },
    DOB: { type: GraphQLString },
    following: { type: new GraphQLList(GraphQLID) },
    followers: { type: new GraphQLList(GraphQLID) },
    blockedUsers: { type: new GraphQLList(GraphQLID) },
    pendingRequests: { type: new GraphQLList(GraphQLID) },
    status: { type: GQLStatusEnum },
    accountPrivacy: { type: GQLAccountPrivacyEnum },
    friends: { type: new GraphQLList(GraphQLID) },
  },
});

export const getUserByIdResponse = new GraphQLObjectType({
  name: "getUserByIdResponse",
  fields: {
    message: {
      type: GraphQLString,
    },
    user: { type: oneUserType },
  },
});
