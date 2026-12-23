use super::Operation;
use Operation::*;
pub const ALL: [Operation; 11] = [
    Login,
    CreateTable,
    Select,
    Insert,
    Update,
    Delete,
    Connect,
    CreateSchema,
    UseSchema,
    NextValue,
    InsertWithSequence,
];
