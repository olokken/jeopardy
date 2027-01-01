import { imageSizeValidator, songValidator } from './schema'
import { isStaticImage } from './image'
import { v, type Infer } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import { mutation, type MutationCtx } from './_generated/server'
import { gameArgs, patchGame, requireGame } from './access'
import { CATEGORY_LIMITS, ROW_LIMITS, nameSchema, questionSchema, willHaveImage } from './rules'

type Category = Doc<'games'>['categories'][number]
type Question = Category['questions'][number]

const categoryArgs = { ...gameArgs, categoryId: v.string() }
const cellArgs = { ...categoryArgs, row: v.number() }

export function getRowCount(categories: Category[]) {
  return categories[0]?.questions.length ?? 0
}

function updateCategory(
  categories: Category[],
  categoryId: string,
  update: (category: Category) => Category,
) {
  if (!categories.some(({ id }) => id === categoryId)) throw new Error('No such category')
  return categories.map((category) => (category.id === categoryId ? update(category) : category))
}

function checkRow(categories: Category[], row: number) {
  const isOnBoard = Number.isInteger(row) && row >= 0 && row < getRowCount(categories)
  if (!isOnBoard) throw new Error('No such row')
}

function updateQuestion(
  categories: Category[],
  { categoryId, row }: { categoryId: string; row: number },
  update: (question: Question) => Question,
) {
  checkRow(categories, row)
  return updateCategory(categories, categoryId, (category) => ({
    ...category,
    questions: category.questions.map((question, index) =>
      index === row ? update(question) : question,
    ),
  }))
}

export const addCategory = mutation({
  args: { ...gameArgs, categoryId: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { categories } = game
    if (categories.length >= CATEGORY_LIMITS.max) throw new Error('Too many categories')

    const id = args.categoryId ?? crypto.randomUUID()
    if (categories.some((category) => category.id === id)) throw new Error('Duplicate category')
    const category = {
      id,
      name: `Category ${categories.length + 1}`,
      questions: Array.from({ length: getRowCount(categories) }, () => null),
    }
    await patchGame(ctx, game, { categories: [...categories, category] })
    return null
  },
})

export const moveCategory = mutation({
  args: { ...categoryArgs, toIndex: v.number(), version: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { categoryId, toIndex } = args
    const category = game.categories.find(({ id }) => id === categoryId)
    if (!category || !game.categories[toIndex]) throw new Error('No such category')

    const categories = game.categories.filter(({ id }) => id !== categoryId)
    categories.splice(toIndex, 0, category)
    await patchGame(ctx, game, { categories })
    return null
  },
})

export const renameCategory = mutation({
  args: { ...categoryArgs, name: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { categories } = game
    const name = nameSchema.parse(args.name)
    await patchGame(ctx, game, {
      categories: updateCategory(categories, args.categoryId, (category) => ({
        ...category,
        name,
      })),
    })
    return null
  },
})

function getSharedImage(ctx: MutationCtx, imageId: Id<'_storage'>) {
  return ctx.db
    .query('sharedImages')
    .withIndex('by_image', (q) => q.eq('imageId', imageId))
    .unique()
}

function getImageIds(questions: Question[]) {
  return questions
    .flatMap((question) => [question?.imageId, question?.answerImageId])
    .filter((id) => id !== undefined)
}

export async function retainImages(ctx: MutationCtx, questions: Question[]) {
  await Promise.all(
    getImageIds(questions).map(async (imageId) => {
      if (!(await ctx.db.system.get('_storage', imageId))) throw new Error('Image unavailable')
      const shared = await getSharedImage(ctx, imageId)
      if (shared)
        await ctx.db.patch('sharedImages', shared._id, { references: shared.references + 1 })
      else await ctx.db.insert('sharedImages', { imageId, references: 2 })
    }),
  )
}

async function releaseImage(ctx: MutationCtx, imageId: Id<'_storage'>) {
  const shared = await getSharedImage(ctx, imageId)
  if (!shared) return ctx.storage.delete(imageId)
  if (shared.references === 2) return ctx.db.delete('sharedImages', shared._id)
  await ctx.db.patch('sharedImages', shared._id, { references: shared.references - 1 })
}

export async function deleteImages(ctx: MutationCtx, questions: Question[]) {
  await Promise.all(getImageIds(questions).map((id) => releaseImage(ctx, id)))
}

export const deleteCategory = mutation({
  args: categoryArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { categories } = game
    if (categories.length <= CATEGORY_LIMITS.min) throw new Error('Too few categories')

    const category = categories.find(({ id }) => id === args.categoryId)
    if (category) await deleteImages(ctx, category.questions)
    await patchGame(ctx, game, {
      ...(game.play?.type === 'question' &&
        game.play.categoryId === args.categoryId && { play: undefined }),
      categories: categories.filter(({ id }) => id !== args.categoryId),
    })
    return null
  },
})

export const addRow = mutation({
  args: gameArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { categories } = game
    if (getRowCount(categories) >= ROW_LIMITS.max) throw new Error('Too many rows')

    await patchGame(ctx, game, {
      categories: categories.map((category) => ({
        ...category,
        questions: [...category.questions, null],
      })),
    })
    return null
  },
})

export const deleteRow = mutation({
  args: { ...gameArgs, row: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { categories } = game
    checkRow(categories, args.row)
    if (getRowCount(categories) <= ROW_LIMITS.min) throw new Error('Too few rows')
    await deleteImages(
      ctx,
      categories.map((category) => category.questions[args.row] ?? null),
    )

    const { play } = game
    await patchGame(ctx, game, {
      ...(play?.type === 'question' &&
        play.row >= args.row && {
          play: play.row === args.row ? undefined : { ...play, row: play.row - 1 },
        }),
      categories: categories.map((category) => ({
        ...category,
        questions: category.questions.filter((_, index) => index !== args.row),
      })),
    })
    return null
  },
})

function findQuestion(
  categories: Category[],
  { categoryId, row }: { categoryId: string; row: number },
) {
  return categories.find((category) => category.id === categoryId)?.questions[row]
}

const imageValidator = v.object({
  size: imageSizeValidator,
  type: v.union(v.literal('image/webp'), v.literal('image/avif')),
  bytes: v.bytes(),
})

async function updateImage(
  ctx: MutationCtx,
  previous: NonNullable<Question>['imageId'],
  change: Infer<typeof imageValidator> | null | undefined,
) {
  if (change === undefined) return previous
  if (change && !isStaticImage(change.type, change.bytes)) throw new Error('Invalid image')
  if (previous) await releaseImage(ctx, previous)
  if (!change) return undefined
  return ctx.storage.store(new Blob([change.bytes], { type: change.type }))
}

export const getImage = mutation({
  args: { ...cellArgs, revision: v.string() },
  returns: v.union(v.null(), v.object({ type: v.string(), bytes: v.bytes() })),
  handler: async (ctx, args) => {
    const { categories } = await requireGame(ctx, args)
    const question = findQuestion(categories, args)
    const id =
      question?.imageRevision === args.revision
        ? question.imageId
        : question?.answerImageRevision === args.revision
          ? question.answerImageId
          : undefined
    if (!id) return null
    const image = await ctx.storage.get(id)
    if (!image) throw new Error('Image unavailable')
    return { type: image.type, bytes: await image.arrayBuffer() }
  },
})

export const saveQuestion = mutation({
  args: {
    ...cellArgs,
    question: v.string(),
    answer: v.string(),
    song: songValidator,
    answerImage: v.optional(v.union(imageValidator, v.null())),
    image: v.optional(v.union(imageValidator, v.null())),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { categories } = game
    const current = findQuestion(categories, args)
    const { image, answerImage } = args
    const { question, answer, song } = questionSchema.parse({
      ...args,
      hasImage: willHaveImage(!!current?.imageId, image),
      hasAnswerImage: willHaveImage(!!current?.answerImageId, answerImage),
    })
    const imageSize = image?.size ?? current?.imageSize
    const answerImageSize = answerImage?.size ?? current?.answerImageSize
    const [imageId, answerImageId] = await Promise.all([
      updateImage(ctx, current?.imageId, image),
      updateImage(ctx, current?.answerImageId, answerImage),
    ])
    await patchGame(ctx, game, {
      categories: updateQuestion(categories, args, () => ({
        question,
        answer,
        ...(song && { song }),
        ...(answerImageId && {
          answerImageId,
          ...(answerImageSize && { answerImageSize }),
          answerImageRevision:
            !answerImage && current?.answerImageRevision
              ? current.answerImageRevision
              : crypto.randomUUID(),
        }),
        ...(imageId && {
          imageId,
          ...(imageSize && { imageSize }),
          imageRevision:
            !image && current?.imageRevision ? current.imageRevision : crypto.randomUUID(),
        }),
        isUsed: current?.isUsed ?? false,
      })),
    })
    return null
  },
})

export const moveQuestion = mutation({
  args: { ...cellArgs, toRow: v.number(), version: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { categories, play } = game
    const { categoryId, row, toRow } = args
    checkRow(categories, row)
    checkRow(categories, toRow)
    const moved = updateCategory(categories, categoryId, (category) => {
      const questions = [...category.questions]
      const question = questions[row]
      if (!question) throw new Error('No question in this cell')
      questions[row] = questions[toRow] ?? null
      questions[toRow] = question
      return { ...category, questions }
    })

    const movesOpenQuestion =
      play?.type === 'question' &&
      play.categoryId === categoryId &&
      (play.row === row || play.row === toRow)
    await patchGame(ctx, game, {
      categories: moved,
      ...(movesOpenQuestion && { play: { ...play, row: play.row === row ? toRow : row } }),
    })
    return null
  },
})

export const clearQuestion = mutation({
  args: cellArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { categories } = game
    const current = findQuestion(categories, args)
    if (current) await deleteImages(ctx, [current])
    await patchGame(ctx, game, {
      ...(game.play?.type === 'question' &&
        game.play.categoryId === args.categoryId &&
        game.play.row === args.row && { play: undefined }),
      categories: updateQuestion(categories, args, () => null),
    })
    return null
  },
})

export const setQuestionUsed = mutation({
  args: { ...cellArgs, id: v.optional(v.string()), isUsed: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const game = await requireGame(ctx, args)
    const { categories } = game
    if (
      args.id !== undefined &&
      (game.play?.type !== 'question' ||
        game.play.id !== args.id ||
        game.play.row !== args.row ||
        game.play.categoryId !== args.categoryId)
    )
      return null
    await patchGame(ctx, game, {
      ...(args.id !== undefined && { play: undefined }),
      categories: updateQuestion(categories, args, (question) => {
        if (!question) throw new Error('No question in this cell')
        return { ...question, isUsed: args.isUsed }
      }),
    })
    return null
  },
})
